import AsyncStorage from '@react-native-async-storage/async-storage';
import { banks, categories, creditCards, offers } from '../data/seedData';
import type { Bank, CardOffer, CreditCard, OfferCategory } from '../types/models';

const catalogStorageKey = 'offer-tracker.live-offers.v1';
const catalogOffers = [...offers];
let catalogWriteQueue = Promise.resolve();
const validNumberArray = (value: unknown, min: number, max: number): boolean =>
  value === undefined || (Array.isArray(value)
    && value.every((item) => typeof item === 'number' && Number.isInteger(item) && item >= min && item <= max));

const isStoredOffer = (value: unknown): value is CardOffer => {
  if (typeof value !== 'object' || value === null) return false;
  const offer = value as Partial<CardOffer>;
  const categories: OfferCategory[] = [
    'DINING', 'GROCERIES', 'ONLINE_SHOPPING', 'FASHION_RETAIL', 'TRAVEL_HOTELS',
    'HEALTH_WELLNESS', 'ELECTRONICS_EPP', 'AUTOMOTIVE_FUEL',
  ];
  const discountTypes: CardOffer['discountType'][] = ['PERCENTAGE', 'FLAT_LKR', 'INSTALLMENT_0_PERCENT', 'BOGO'];
  return typeof offer.id === 'string'
    && typeof offer.title === 'string'
    && typeof offer.merchantName === 'string'
    && typeof offer.bankId === 'string'
    && banks.some((bank) => bank.id === offer.bankId)
    && categories.includes(offer.category as OfferCategory)
    && discountTypes.includes(offer.discountType as CardOffer['discountType'])
    && Array.isArray(offer.eligibleCardIds)
    && offer.eligibleCardIds.length > 0
    && offer.eligibleCardIds.every((id) =>
      typeof id === 'string' && creditCards.some((card) => card.id === id && card.bankId === offer.bankId))
    && Array.isArray(offer.termsSummary)
    && offer.termsSummary.length > 0
    && offer.termsSummary.every((term) => typeof term === 'string')
    && typeof offer.validUntil === 'string'
    && /^\d{4}-\d{2}-\d{2}$/.test(offer.validUntil)
    && Number.isFinite(Date.parse(`${offer.validUntil}T00:00:00Z`))
    && new Date(`${offer.validUntil}T00:00:00Z`).toISOString().slice(0, 10) === offer.validUntil
    && (offer.discountPercentage === undefined || (typeof offer.discountPercentage === 'number'
      && Number.isFinite(offer.discountPercentage) && offer.discountPercentage >= 0 && offer.discountPercentage <= 100))
    && (offer.flatDiscountLkr === undefined || (typeof offer.flatDiscountLkr === 'number'
      && Number.isFinite(offer.flatDiscountLkr) && offer.flatDiscountLkr >= 0))
    && (offer.maxDiscountCapLkr === undefined || offer.maxDiscountCapLkr === null
      || (typeof offer.maxDiscountCapLkr === 'number' && Number.isFinite(offer.maxDiscountCapLkr) && offer.maxDiscountCapLkr >= 0))
    && (offer.minBillValueLkr === undefined || offer.minBillValueLkr === null
      || (typeof offer.minBillValueLkr === 'number' && Number.isFinite(offer.minBillValueLkr) && offer.minBillValueLkr >= 0))
    && validNumberArray(offer.installmentMonths, 1, 120)
    && validNumberArray(offer.validDaysOfWeek, 0, 6)
    && validNumberArray(offer.validDaysOfMonth, 1, 31)
    && (offer.promoCode === undefined || typeof offer.promoCode === 'string')
    && (offer.discountType !== 'PERCENTAGE' || typeof offer.discountPercentage === 'number')
    && (offer.discountType !== 'FLAT_LKR' || typeof offer.flatDiscountLkr === 'number');
};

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
  replaceOffersForBank(bankId: string, bankOffers: CardOffer[]): Promise<void>;
  restoreOffers(): Promise<void>;
}

export const localOfferRepository: OfferRepository = {
  getOffers(query = {}) {
    const search = query.search?.trim().toLocaleLowerCase();
    return catalogOffers.filter((offer) =>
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
      grouped[category.id] = catalogOffers.filter((offer) => offer.category === category.id);
      return grouped;
    }, {} as Record<OfferCategory, CardOffer[]>);
  },
  getOfferById(id) {
    return catalogOffers.find((offer) => offer.id === id);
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
  async replaceOffersForBank(bankId, bankOffers) {
    if (!banks.some((bank) => bank.id === bankId)
      || bankOffers.some((offer) => offer.bankId !== bankId || !isStoredOffer(offer))
      || new Set(bankOffers.map((offer) => offer.id)).size !== bankOffers.length) {
      throw new Error(`Offers are invalid for bank "${bankId}".`);
    }

    const write = catalogWriteQueue.then(async () => {
      if (bankOffers.some((offer) => catalogOffers.some((saved) =>
        saved.bankId !== bankId && saved.id === offer.id))) {
        throw new Error(`Offer IDs must be unique across banks.`);
      }
      const updatedCatalog = [
        ...catalogOffers.filter((offer) => offer.bankId !== bankId),
        ...bankOffers,
      ];
      await AsyncStorage.setItem(catalogStorageKey, JSON.stringify(updatedCatalog));
      catalogOffers.splice(0, catalogOffers.length, ...updatedCatalog);
    });
    catalogWriteQueue = write.catch(() => undefined);
    await write;
  },
  async restoreOffers() {
    const savedCatalog = await AsyncStorage.getItem(catalogStorageKey);
    if (!savedCatalog) return;

    try {
      const parsed: unknown = JSON.parse(savedCatalog);
      if (!Array.isArray(parsed)
        || parsed.some((offer) => !isStoredOffer(offer))
        || new Set(parsed.map((offer) => (offer as CardOffer).id)).size !== parsed.length) {
        return;
      }
      catalogOffers.splice(0, catalogOffers.length, ...(parsed as CardOffer[]));
    } catch {
      return;
    }
  },
};
