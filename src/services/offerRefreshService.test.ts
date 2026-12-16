import assert from 'node:assert/strict';
import test from 'node:test';
import { offers } from '../data/seedData';
import { useOfferCatalogStore } from '../store/useOfferCatalogStore';
import { localOfferRepository, type OfferCatalogStorage } from './offerRepository';
import { refreshOffersFromText } from './offerRefreshService';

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

test('persists validated extracted offers without replacing unrelated offers', async () => {
  const storage = new MemoryStorage();
  await localOfferRepository.initialize(storage);
  const liveOffer = {
    ...offers[0],
    id: 'live-ai-offer',
    title: 'AI extracted live offer',
  };

  const extracted = await refreshOffersFromText({
    provider: 'openai',
    apiKey: 'test-key',
    bankId: 'commercial',
    sourceUrl: 'https://www.combank.lk/rewards-promotions',
    pageContent: 'The card receives a 25% discount.',
    fetcher: async () => new Response(JSON.stringify({
      choices: [{ message: { content: JSON.stringify({ offers: [liveOffer] }) } }],
    }), { status: 200 }),
  });

  assert.deepEqual(extracted.map((offer) => offer.id), ['live-ai-offer']);
  assert.equal(localOfferRepository.getOfferById('live-ai-offer')?.title, 'AI extracted live offer');
  assert.equal(localOfferRepository.getOfferById(offers[1].id)?.title, offers[1].title);
  assert.ok(useOfferCatalogStore.getState().offers.some((offer) => offer.id === 'live-ai-offer'));
  assert.equal(localOfferRepository.getRefreshMetadata().lastRefreshStatus, 'success');
});
