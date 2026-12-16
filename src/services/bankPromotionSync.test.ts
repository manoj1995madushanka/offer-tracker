import assert from 'node:assert/strict';
import test from 'node:test';
import { offers } from '../data/seedData';
import { createOfferRepository, type OfferCatalogStorage } from './offerRepository';
import {
  bankPromotionSources,
  isAllowedByRobots,
  parseRobotsRules,
  refreshBankPromotions,
} from './bankPromotionSync';
import type { BankPromotionSource } from './bankPromotionSync';
import type { CardOffer } from '../types/models';

class MemoryStorage implements OfferCatalogStorage {
  private readonly values = new Map<string, string>();

  async getItem(key: string) {
    return this.values.get(key) ?? null;
  }

  async setItem(key: string, value: string) {
    this.values.set(key, value);
  }

  async removeItem(key: string) {
    this.values.delete(key);
  }
}

const source = (bankId: string, url: string): BankPromotionSource => ({ bankId, url });
const response = (body: string, status = 200): Response => new Response(body, { status });
const offerForBank = (bankId: string, id: string): CardOffer => {
  const seedOffer = offers.find((offer) => offer.bankId === bankId);
  if (!seedOffer) throw new Error(`Missing seed offer for ${bankId}`);
  return { ...seedOffer, id, title: `Live ${bankId} offer` };
};

test('contains one configured source for each of the nine supported banks', () => {
  assert.equal(bankPromotionSources.length, 9);
  assert.deepEqual(new Set(bankPromotionSources.map((item) => item.bankId)), new Set([
    'commercial', 'sampath', 'hnb', 'ntb', 'boc', 'seylan', 'dfcc', 'hsbc', 'ndb',
  ]));
});

test('robots parser applies the most specific allow/disallow rule and crawl delay', () => {
  const rules = parseRobotsRules([
    'User-agent: *',
    'Disallow: /offers',
    'Allow: /offers/public',
    'Crawl-delay: 2',
  ].join('\n'));

  assert.equal(isAllowedByRobots('/offers/private', rules.paths), false);
  assert.equal(isAllowedByRobots('/offers/public/sale', rules.paths), true);
  assert.equal(rules.crawlDelayMs, 2000);
});

test('partial refresh updates allowed bank offers and preserves offers for a disallowed source', async () => {
  const repository = createOfferRepository(new MemoryStorage());
  await repository.initialize();
  const allowed = source('commercial', 'https://commercial.example/offers');
  const disallowed = source('sampath', 'https://sampath.example/blocked');
  const fetchedUrls: string[] = [];

  const result = await refreshBankPromotions({
    provider: 'openai',
    sources: [allowed, disallowed],
    isSourcePermitted: () => true,
    dependencies: {
      getApiKey: async () => 'test-key',
      repository,
      fetchPage: async (url) => {
        fetchedUrls.push(url);
        if (url.endsWith('/robots.txt')) {
          return response(url.includes('sampath')
            ? 'User-agent: *\nDisallow: /blocked'
            : 'User-agent: *\nDisallow:');
        }
        return response('<html><body>Commercial promotion</body></html>');
      },
      extractOffers: async ({ bankId }) => [offerForBank(bankId, `${bankId}-live`)],
      sources: [allowed, disallowed],
      concurrency: 2,
      timeoutMs: 1000,
      minimumHostIntervalMs: 0,
    },
  });

  assert.deepEqual(result.refreshedBankIds, ['commercial']);
  assert.equal(result.failures.length, 1);
  assert.equal(result.failures[0].bankId, 'sampath');
  assert.equal(result.failures[0].stage, 'robots');
  assert.equal(repository.getOfferById('commercial-live')?.title, 'Live commercial offer');
  assert.equal(repository.getOffers({ bankId: 'commercial' }).length, 1);
  assert.ok(repository.getOffers({ bankId: 'sampath' }).length > 0);
  assert.equal(fetchedUrls.some((url) => url === disallowed.url), false);
});

test('permission denial prevents network requests and preserves last-known offers', async () => {
  const storage = new MemoryStorage();
  const repository = createOfferRepository(storage);
  await repository.initialize();
  const sourceToDeny = source('commercial', 'https://commercial.example/offers');
  let fetchCount = 0;
  const originalCount = repository.getOffers({ bankId: 'commercial' }).length;

  const result = await refreshBankPromotions({
    provider: 'gemini',
    sources: [sourceToDeny],
    isSourcePermitted: () => false,
    dependencies: {
      getApiKey: async () => 'test-key',
      repository,
      fetchPage: async () => {
        fetchCount += 1;
        return response('');
      },
      extractOffers: async () => [],
      sources: [sourceToDeny],
      concurrency: 1,
      timeoutMs: 1000,
      minimumHostIntervalMs: 0,
    },
  });

  assert.equal(fetchCount, 0);
  assert.equal(result.failures[0].stage, 'policy');
  assert.equal(repository.getOffers({ bankId: 'commercial' }).length, originalCount);
});

test('limits concurrent bank requests to the configured upper bound', async () => {
  const repository = createOfferRepository(new MemoryStorage());
  await repository.initialize();
  const sources = [
    source('commercial', 'https://commercial.example/offers'),
    source('sampath', 'https://sampath.example/offers'),
    source('hnb', 'https://hnb.example/offers'),
    source('ntb', 'https://ntb.example/offers'),
  ];
  let inFlight = 0;
  let maximumInFlight = 0;

  const result = await refreshBankPromotions({
    provider: 'gemini',
    sources,
    isSourcePermitted: () => true,
    dependencies: {
      getApiKey: async () => 'test-key',
      repository,
      fetchPage: async (url) => {
        inFlight += 1;
        maximumInFlight = Math.max(maximumInFlight, inFlight);
        await new Promise((resolve) => setTimeout(resolve, 2));
        inFlight -= 1;
        return url.endsWith('/robots.txt')
          ? response('User-agent: *\nDisallow:')
          : response('<p>Promotion</p>');
      },
      extractOffers: async ({ bankId }) => [offerForBank(bankId, `${bankId}-concurrent`)],
      sources,
      concurrency: 2,
      timeoutMs: 1000,
      minimumHostIntervalMs: 0,
    },
  });

  assert.equal(result.refreshedBankIds.length, 4);
  assert.ok(maximumInFlight <= 2);
});

test('missing provider key returns source failures without fetching bank pages', async () => {
  const repository = createOfferRepository(new MemoryStorage());
  await repository.initialize();
  const sources = bankPromotionSources.slice(0, 2);
  let fetchCount = 0;

  const result = await refreshBankPromotions({
    provider: 'claude',
    sources,
    isSourcePermitted: () => true,
    dependencies: {
      getApiKey: async () => null,
      repository,
      fetchPage: async () => {
        fetchCount += 1;
        return response('');
      },
      extractOffers: async () => [],
      sources,
      concurrency: 2,
      timeoutMs: 1000,
      minimumHostIntervalMs: 0,
    },
  });

  assert.equal(fetchCount, 0);
  assert.deepEqual(result.failures.map((item) => item.stage), ['provider', 'provider']);
  assert.equal(repository.getRefreshMetadata().lastRefreshStatus, 'failed');
});

test('provider and persistence failures never replace a bank catalog', async () => {
  const repository = createOfferRepository(new MemoryStorage());
  await repository.initialize();
  const oneSource = source('commercial', 'https://commercial.example/offers');
  const original = repository.getOffers({ bankId: 'commercial' });

  const providerFailure = await refreshBankPromotions({
    provider: 'openai',
    sources: [oneSource],
    isSourcePermitted: () => true,
    dependencies: {
      getApiKey: async () => 'test-key',
      repository,
      fetchPage: async (url) => url.endsWith('/robots.txt')
        ? response('User-agent: *\nDisallow:')
        : response('<p>Promotion</p>'),
      extractOffers: async () => { throw new Error('Provider request failed.'); },
      sources: [oneSource],
      concurrency: 1,
      timeoutMs: 1000,
      minimumHostIntervalMs: 0,
    },
  });

  assert.equal(providerFailure.failures[0].stage, 'provider');
  assert.deepEqual(repository.getOffers({ bankId: 'commercial' }), original);
});

test('invalid offer data is reported as validation failure and does not replace stored bank offers', async () => {
  const repository = createOfferRepository(new MemoryStorage());
  await repository.initialize();
  const oneSource = source('commercial', 'https://commercial.example/offers');
  const original = repository.getOffers({ bankId: 'commercial' });

  const result = await refreshBankPromotions({
    provider: 'openai',
    sources: [oneSource],
    isSourcePermitted: () => true,
    dependencies: {
      getApiKey: async () => 'test-key',
      repository,
      fetchPage: async (url) => url.endsWith('/robots.txt')
        ? response('User-agent: *\nDisallow:')
        : response('<p>Promotion</p>'),
      extractOffers: async () => [{ ...offerForBank('commercial', 'bad-offer'), bankId: 'sampath' }],
      sources: [oneSource],
      concurrency: 1,
      timeoutMs: 1000,
      minimumHostIntervalMs: 0,
    },
  });

  assert.equal(result.failures[0].stage, 'validate');
  assert.deepEqual(repository.getOffers({ bankId: 'commercial' }), original);
});
