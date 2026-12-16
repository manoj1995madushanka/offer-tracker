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

test('repository persists live offers and refresh metadata, retaining query behavior', async () => {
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

test('unsupported catalog schema is discarded and seed offers remain available', async () => {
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

test('invalid live catalog is rejected without replacing the current catalog', async () => {
  const repository = createOfferRepository(new MemoryStorage());
  await repository.initialize();

  await assert.rejects(repository.saveLiveCatalog([{ ...offers[0], id: '' }]), /Invalid live offer catalog/);
  assert.equal(repository.getOffers().length, offers.length);
});

test('non-finite live offer values are rejected', async () => {
  const repository = createOfferRepository(new MemoryStorage());
  await repository.initialize();

  await assert.rejects(
    repository.saveLiveCatalog([{ ...offers[0], discountPercentage: Number.NaN }]),
    /Invalid live offer catalog/,
  );
  assert.equal(repository.getOffers().length, offers.length);
});
