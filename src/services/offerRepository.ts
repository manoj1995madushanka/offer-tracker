import { banks, categories, creditCards, offers } from '../data/seedData';
import type { Bank, CardOffer, CreditCard, OfferCategory } from '../types/models';

export interface OfferQuery {
  category?: OfferCategory;
  bankId?: string;
  search?: string;
}

export interface OfferRepository {
  getOffers(query?: OfferQuery): CardOffer[];
  getOffersGroupedByCategory(): Record<OfferCategory, CardOffer[]>;
  getOfferById(id: string): CardOffer | undefined;
  getBanks(): Bank[];
  getCards(): CreditCard[];
  getCategories(): typeof categories;
}

export const localOfferRepository: OfferRepository = {
  getOffers(query = {}) {
    const search = query.search?.trim().toLocaleLowerCase();
    return offers.filter((offer) =>
      (!query.category || offer.category === query.category)
      && (!query.bankId || offer.bankId === query.bankId)
      && (!search
        || offer.title.toLocaleLowerCase().includes(search)
        || offer.merchantName.toLocaleLowerCase().includes(search)
        || offer.termsSummary.some((term) => term.toLocaleLowerCase().includes(search))),
    );
  },
  getOffersGroupedByCategory() {
    return categories.reduce((grouped, category) => {
      grouped[category.id] = offers.filter((offer) => offer.category === category.id);
      return grouped;
    }, {} as Record<OfferCategory, CardOffer[]>);
  },
  getOfferById(id) {
    return offers.find((offer) => offer.id === id);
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
