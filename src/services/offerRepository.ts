import { banks, categories, creditCards } from '../data/seedData';
import { useOfferCatalogStore } from '../store/useOfferCatalogStore';
import type { Bank, CardOffer, CreditCard, OfferCategory } from '../types/models';

export interface OfferQuery {
  category?: OfferCategory;
  bankId?: string;
  search?: string;
}

export interface OfferRepository {
  getOffers(query?: OfferQuery): CardOffer[];
  refreshOffers(offers: CardOffer[]): number;
  getOffersGroupedByCategory(): Record<OfferCategory, CardOffer[]>;
  getOfferById(id: string): CardOffer | undefined;
  getBanks(): Bank[];
  getCards(): CreditCard[];
  getCategories(): typeof categories;
}

export const localOfferRepository: OfferRepository = {
  getOffers(query = {}) {
    const search = query.search?.trim().toLocaleLowerCase();
    return useOfferCatalogStore.getState().offers.filter((offer) =>
      (!query.category || offer.category === query.category)
      && (!query.bankId || offer.bankId === query.bankId)
      && (!search
        || offer.title.toLocaleLowerCase().includes(search)
        || offer.merchantName.toLocaleLowerCase().includes(search)
        || offer.termsSummary.some((term) => term.toLocaleLowerCase().includes(search))),
    );
  },
  refreshOffers(freshOffers) {
    return useOfferCatalogStore.getState().refreshOffers(freshOffers);
  },
  getOffersGroupedByCategory() {
    return categories.reduce((grouped, category) => {
      grouped[category.id] = useOfferCatalogStore.getState().offers
        .filter((offer) => offer.category === category.id);
      return grouped;
    }, {} as Record<OfferCategory, CardOffer[]>);
  },
  getOfferById(id) {
    return useOfferCatalogStore.getState().offers.find((offer) => offer.id === id);
  },
  getBanks() {
    return banks;
  },
  getCards() {
    return creditCards;
  },
  getCategories() {
    return categories;
  },
};
