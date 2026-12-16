import assert from 'node:assert/strict';
import test from 'node:test';
import { creditCards } from '../data/seedData';
import type { CardOffer } from '../types/models';
import { bankPromotionSources, refreshBankPromotions, type FetchPage } from './bankPromotionSync';

const offerFor = (bankId: string, id = `${bankId}-offer`): CardOffer => ({
  id,
  title: '10% off',
  merchantName: 'Example Shop',
  category: 'DINING',
  bankId,
  eligibleCardIds: [creditCards.find((card) => card.bankId === bankId)!.id],
  discountType: 'PERCENTAGE',
  discountPercentage: 10,
  validUntil: '2027-12-31',
  termsSummary: ['Participating outlets only.'],
});

const response = (body: string, status = 200): Response =>
  new Response(body, { status });

test('registers the nine requested bank promotion sources', () => {
  assert.deepEqual(bankPromotionSources, [
    { bankId: 'commercial', url: 'https://www.combank.lk/rewards-promotions' },
    { bankId: 'sampath', url: 'https://www.sampath.lk/sampath-cards/credit-card-offer' },
    { bankId: 'hnb', url: 'https://www.hnb.lk/card-promotion' },
    { bankId: 'ntb', url: 'https://www.nationstrust.com/promotions' },
    { bankId: 'boc', url: 'https://www.boc.lk/personal-banking/card-offers' },
    { bankId: 'seylan', url: 'https://www.seylan.lk/promotions' },
    { bankId: 'dfcc', url: 'https://www.dfcc.lk/credit-card-offers' },
    { bankId: 'hsbc', url: 'https://www.hsbc.bank.in/credit-cards/offers/' },
    { bankId: 'ndb', url: 'https://www.ndbbank.com/cards/card-offers' },
  ]);
});

test('refreshes valid banks and preserves the last-known offers for failed banks', async () => {
  const saved = new Map<string, CardOffer[]>([
    ['commercial', [offerFor('commercial', 'commercial-old')]],
    ['sampath', [offerFor('sampath', 'sampath-old')]],
  ]);
  const fetchPage: FetchPage = async (url) => {
    if (url.endsWith('/robots.txt')) return response('User-agent: *\nAllow: /');
    if (url.includes('sampath.example')) return response('temporarily unavailable', 503);
    return response('<html>offers</html>');
  };

  const result = await refreshBankPromotions({
    isSourcePermitted: () => true,
    sources: [
      { bankId: 'commercial', url: 'https://commercial.example/offers' },
      { bankId: 'sampath', url: 'https://sampath.example/offers' },
    ],
    fetchPage,
    extractOffers: async ({ bank }) => [offerFor(bank.id)],
    repository: {
      async replaceOffersForBank(bankId, bankOffers) {
        saved.set(bankId, bankOffers);
      },
    },
  });

  assert.deepEqual(result.refreshedBankIds, ['commercial']);
  assert.deepEqual(result.failures.map(({ bankId, stage }) => [bankId, stage]), [['sampath', 'fetch']]);
  assert.deepEqual(saved.get('commercial')?.map(({ id }) => id), ['commercial-offer']);
  assert.deepEqual(saved.get('sampath')?.map(({ id }) => id), ['sampath-old']);
});

test('does not fetch pages disallowed by robots.txt or replace their catalog', async () => {
  let pageFetched = false;
  let replaced = false;
  const fetchPage: FetchPage = async (url) => {
    if (url.endsWith('/robots.txt')) return response('User-agent: *\nDisallow: /offers');
    pageFetched = true;
    return response('<html />');
  };

  const result = await refreshBankPromotions({
    isSourcePermitted: () => true,
    sources: [{ bankId: 'commercial', url: 'https://commercial.example/offers' }],
    fetchPage,
    extractOffers: async () => [offerFor('commercial')],
    repository: {
      async replaceOffersForBank() {
        replaced = true;
      },
    },
  });

  assert.equal(pageFetched, false);
  assert.equal(replaced, false);
  assert.equal(result.failures[0]?.stage, 'robots');
});

test('respects robots.txt end-of-path anchors', async () => {
  const fetchPage: FetchPage = async (url) =>
    response(url.endsWith('/robots.txt') ? 'User-agent: *\nDisallow: /offers$' : '<html />');
  const result = await refreshBankPromotions({
    isSourcePermitted: () => true,
    sources: [
      { bankId: 'commercial', url: 'https://commercial-anchor.example/offers' },
      { bankId: 'sampath', url: 'https://sampath-anchor.example/offers/news' },
    ],
    fetchPage,
    extractOffers: async ({ bank }) => [offerFor(bank.id)],
    repository: { async replaceOffersForBank() {} },
  });

  assert.deepEqual(result.refreshedBankIds, ['sampath']);
  assert.deepEqual(result.failures.map(({ bankId, stage }) => [bankId, stage]), [['commercial', 'robots']]);
});

test('does not contact a source when its terms or access policy is not approved', async () => {
  let fetched = false;
  const result = await refreshBankPromotions({
    isSourcePermitted: () => false,
    sources: [{ bankId: 'commercial', url: 'https://commercial.example/offers' }],
    fetchPage: async () => {
      fetched = true;
      return response('');
    },
    extractOffers: async ({ bank }) => [offerFor(bank.id)],
    repository: { async replaceOffersForBank() {} },
  });

  assert.equal(fetched, false);
  assert.equal(result.failures[0]?.stage, 'policy');
});

test('rejects invalid extraction output without replacing the bank catalog', async () => {
  let replaced = false;
  const fetchPage: FetchPage = async (url) =>
    response(url.endsWith('/robots.txt') ? 'User-agent: *\nAllow: /' : '<html />');

  const result = await refreshBankPromotions({
    isSourcePermitted: () => true,
    sources: [{ bankId: 'commercial', url: 'https://commercial.example/offers' }],
    fetchPage,
    extractOffers: async () => [offerFor('sampath')],
    repository: {
      async replaceOffersForBank() {
        replaced = true;
      },
    },
  });

  assert.equal(replaced, false);
  assert.equal(result.failures[0]?.stage, 'validate');
});

test('never exceeds the configured concurrency', async () => {
  let activeRequests = 0;
  let peakRequests = 0;
  const fetchPage: FetchPage = async (url) => {
    activeRequests += 1;
    peakRequests = Math.max(peakRequests, activeRequests);
    await new Promise((resolve) => setTimeout(resolve, 2));
    activeRequests -= 1;
    return response(url.endsWith('/robots.txt') ? 'User-agent: *\nAllow: /' : '<html />');
  };
  const sources = ['commercial', 'sampath', 'hnb', 'ntb'].map((bankId) => ({
    bankId,
    url: `https://${bankId}.example/offers`,
  }));

  const result = await refreshBankPromotions({
    isSourcePermitted: () => true,
    sources,
    concurrency: 2,
    fetchPage,
    extractOffers: async ({ bank }) => [offerFor(bank.id)],
    repository: { async replaceOffersForBank() {} },
  });

  assert.equal(result.failures.length, 0);
  assert.equal(peakRequests, 2);
});

test('aborts a source request when it exceeds the timeout', async () => {
  const fetchPage: FetchPage = async (url, signal) => {
    if (url.endsWith('/robots.txt')) return response('User-agent: *\nAllow: /');
    return await new Promise<Response>((_resolve, reject) => {
      signal.addEventListener('abort', () => reject(new Error('request aborted')), { once: true });
    });
  };

  const result = await refreshBankPromotions({
    isSourcePermitted: () => true,
    sources: [{ bankId: 'commercial', url: 'https://commercial-timeout.example/offers' }],
    timeoutMs: 5,
    fetchPage,
    extractOffers: async ({ bank }) => [offerFor(bank.id)],
    repository: { async replaceOffersForBank() {} },
  });

  assert.equal(result.failures[0]?.stage, 'fetch');
  assert.equal(result.refreshedBankIds.length, 0);
});
