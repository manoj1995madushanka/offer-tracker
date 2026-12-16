import { create } from 'zustand';
import { localOfferRepository } from '../services/offerRepository';
import type { CardOffer } from '../types/models';

interface OfferCatalogState {
  offers: CardOffer[];
  syncFromRepository: () => void;
}

export const useOfferCatalogStore = create<OfferCatalogState>((set) => ({
  offers: localOfferRepository.getOffers(),
  syncFromRepository: () => set({ offers: localOfferRepository.getOffers() }),
}));
