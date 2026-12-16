import assert from 'node:assert/strict';
import test from 'node:test';
import { offers } from '../data/seedData';
import {
  createOfferRepository,
  OFFER_CATALOG_SCHEMA_VERSION,
  OFFER_CATALOG_STORAGE_KEY,
} from './offerRepository';
import type { OfferCatalogStorage } from './offerRepository';

class MemoryStorage implements OfferCatalogStorage {
  values = new Map<string, string>();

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

test('repository uses seed offers until a persisted catalog is loaded', async () => {
  const repository = createOfferRepository(new MemoryStorage());

  assert.equal(repository.getOffers().length, offers.length);
  await repository.initialize();
  assert.equal(repository.getOfferById('keells-commercial')?.merchantName, 'Keells');
});

test('repository persists the live catalog and refresh metadata across restarts', async () => {
  const storage = new MemoryStorage();
  const repository = createOfferRepository(storage);
  const liveOffer = { ...offers[0], id: 'live-offer', title: 'Live dining deal' };
  const refreshedAt = '2026-12-16T10:00:00.000Z';

  await repository.initialize();
  await repository.saveLiveCatalog([liveOffer], refreshedAt);

  assert.deepEqual(repository.getOffers({ category: liveOffer.category }), [liveOffer]);
  assert.equal(repository.getOffers({ search: '  LIVE DINING ' }).length, 1);
  assert.equal(repository.getOfferById('live-offer')?.id, 'live-offer');
  assert.equal(repository.getOffersGroupedByCategory()[liveOffer.category][0].id, 'live-offer');
  assert.deepEqual(repository.getRefreshMetadata(), {
    lastAttemptAt: refreshedAt,
    lastSuccessfulRefreshAt: refreshedAt,
    lastRefreshStatus: 'success',
  });

  const reloadedRepository = createOfferRepository(storage);
  await reloadedRepository.initialize();
  assert.equal(reloadedRepository.getOfferById('live-offer')?.title, 'Live dining deal');
});

test('mergeLiveOffers preserves unrelated offers and updates matching IDs', async () => {
  const repository = createOfferRepository(new MemoryStorage());
  const replacement = { ...offers[0], title: 'Updated grocery promotion' };
  const newOffer = { ...offers[1], id: 'new-sampath-promo' };
  await repository.initialize();

  const count = await repository.mergeLiveOffers([replacement, newOffer], '2026-12-16T10:00:00.000Z');

  assert.equal(count, 2);
  assert.equal(repository.getOffers().length, offers.length + 1);
  assert.equal(repository.getOfferById(replacement.id)?.title, 'Updated grocery promotion');
  assert.equal(repository.getOfferById(newOffer.id)?.title, newOffer.title);
});

test('bank replacement updates only one bank and rejects empty or mismatched results', async () => {
  const repository = createOfferRepository(new MemoryStorage());
  const replacement = { ...offers[0], id: 'commercial-live', title: 'New Commercial offer' };
  await repository.initialize();

  await repository.replaceOffersForBank('commercial', [replacement]);

  assert.deepEqual(repository.getOffers({ bankId: 'commercial' }), [replacement]);
  assert.ok(repository.getOffers({ bankId: 'sampath' }).length > 0);
  await assert.rejects(repository.replaceOffersForBank('commercial', []), /Invalid bank offer catalog/);
  await assert.rejects(
    repository.replaceOffersForBank('commercial', [offers[1]]),
    /Invalid bank offer catalog/,
  );
  assert.deepEqual(repository.getOffers({ bankId: 'commercial' }), [replacement]);
});

test('failed refresh records metadata without replacing the last successful catalog', async () => {
  const storage = new MemoryStorage();
  const repository = createOfferRepository(storage);
  const liveOffer = { ...offers[0], id: 'live-offer' };

  await repository.initialize();
  await repository.saveLiveCatalog([liveOffer], '2026-12-15T10:00:00.000Z');
  await repository.recordRefreshFailure('2026-12-16T10:00:00.000Z');

  assert.equal(repository.getOfferById('live-offer')?.id, 'live-offer');
  assert.deepEqual(repository.getRefreshMetadata(), {
    lastAttemptAt: '2026-12-16T10:00:00.000Z',
    lastSuccessfulRefreshAt: '2026-12-15T10:00:00.000Z',
    lastRefreshStatus: 'failed',
  });
});

test('unsupported schema versions are discarded and seed offers remain available', async () => {
  const storage = new MemoryStorage();
  storage.values.set(OFFER_CATALOG_STORAGE_KEY, JSON.stringify({
    schemaVersion: OFFER_CATALOG_SCHEMA_VERSION - 1,
    offers: [{ id: 'obsolete' }],
    refreshMetadata: {},
  }));
  const repository = createOfferRepository(storage);

  await repository.initialize();

  assert.equal(storage.values.has(OFFER_CATALOG_STORAGE_KEY), false);
  assert.equal(repository.getOffers().length, offers.length);
});

test('invalid live offer values and mismatched cards are rejected without replacing the catalog', async () => {
  const storage = new MemoryStorage();
  const repository = createOfferRepository(storage);
  await repository.initialize();

  const invalidOffers = [
    { ...offers[0], discountPercentage: Number.NaN },
    { ...offers[0], discountPercentage: -1 },
    { ...offers[0], discountPercentage: 101 },
    { ...offers[0], discountPercentage: undefined },
    { ...offers[3], flatDiscountLkr: -1 },
    { ...offers[3], flatDiscountLkr: undefined },
    { ...offers[0], maxDiscountCapLkr: -1 },
    { ...offers[0], minBillValueLkr: -1 },
    { ...offers[0], eligibleCardIds: ['sampath-visa-signature'] },
    { ...offers[0], validDaysOfWeek: [7] },
    { ...offers[0], installmentMonths: [0] },
  ];

  for (const invalidOffer of invalidOffers) {
    await assert.rejects(
      repository.saveLiveCatalog([invalidOffer]),
      /Invalid live offer catalog/,
    );
  }
  assert.equal(repository.getOffers().length, offers.length);
});

test('invalid persisted offers are discarded', async () => {
  const storage = new MemoryStorage();
  storage.values.set(OFFER_CATALOG_STORAGE_KEY, JSON.stringify({
    schemaVersion: OFFER_CATALOG_SCHEMA_VERSION,
    offers: [{ ...offers[0], discountPercentage: 150 }],
    refreshMetadata: {
      lastAttemptAt: null,
      lastSuccessfulRefreshAt: null,
      lastRefreshStatus: null,
    },
  }));
  const repository = createOfferRepository(storage);

  await repository.initialize();

  assert.equal(storage.values.has(OFFER_CATALOG_STORAGE_KEY), false);
  assert.equal(repository.getOffers().length, offers.length);
});

test('storage read errors are surfaced to the caller', async () => {
  const storage: OfferCatalogStorage = {
    async getItem() { throw new Error('storage unavailable'); },
    async setItem() {},
    async removeItem() {},
  };
  const repository = createOfferRepository(storage);

  await assert.rejects(repository.initialize(), /storage unavailable/);
});
