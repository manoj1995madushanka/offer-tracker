import { create } from 'zustand';
import { offers as seedOffers } from '../data/seedData';
import type { CardOffer } from '../types/models';

interface OfferCatalogState {
  offers: CardOffer[];
  refreshOffers: (freshOffers: CardOffer[]) => number;
}

export const useOfferCatalogStore = create<OfferCatalogState>((set, get) => ({
  offers: seedOffers,
  refreshOffers: (freshOffers) => {
    const merged = new Map(get().offers.map((offer) => [offer.id, offer]));
    freshOffers.forEach((offer) => merged.set(offer.id, offer));
    const nextOffers = [...merged.values()];
    set({ offers: nextOffers });
    return freshOffers.length;
  },
}));
