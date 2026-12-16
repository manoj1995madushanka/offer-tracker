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
  getRefreshMetadata(): OfferCatalogRefreshMetadata;
  initialize(storage?: OfferCatalogStorage): Promise<void>;
  saveLiveCatalog(offers: CardOffer[], refreshedAt?: string): Promise<void>;
  mergeLiveOffers(offers: CardOffer[], refreshedAt?: string): Promise<number>;
  replaceOffersForBank(bankId: string, offers: CardOffer[], refreshedAt?: string): Promise<void>;
  recordRefreshFailure(attemptedAt?: string): Promise<void>;
}

export const OFFER_CATALOG_STORAGE_KEY = 'offer-tracker-catalog';
export const OFFER_CATALOG_SCHEMA_VERSION = 1;

export interface OfferCatalogStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export interface OfferCatalogRefreshMetadata {
  lastAttemptAt: string | null;
  lastSuccessfulRefreshAt: string | null;
  lastRefreshStatus: 'success' | 'failed' | null;
}

interface PersistedOfferCatalog {
  schemaVersion: number;
  offers: CardOffer[] | null;
  refreshMetadata: OfferCatalogRefreshMetadata;
}

const emptyRefreshMetadata = (): OfferCatalogRefreshMetadata => ({
  lastAttemptAt: null,
  lastSuccessfulRefreshAt: null,
  lastRefreshStatus: null,
});

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

const isOptionalNonNegativeNumber = (value: unknown): boolean =>
  value === undefined || value === null || (isFiniteNumber(value) && value >= 0);

const isValidIntegerList = (value: unknown, min: number, max: number): boolean =>
  value === undefined || (Array.isArray(value)
    && value.every((item) => isFiniteNumber(item)
      && Number.isInteger(item)
      && item >= min
      && item <= max)
    && new Set(value).size === value.length);

const isValidDateOnly = (value: unknown): value is string =>
  typeof value === 'string'
  && /^\d{4}-\d{2}-\d{2}$/.test(value)
  && Number.isFinite(Date.parse(`${value}T00:00:00.000Z`))
  && new Date(`${value}T00:00:00.000Z`).toISOString().slice(0, 10) === value;

const isCardOffer = (value: unknown): value is CardOffer => {
  if (!isRecord(value)
    || typeof value.id !== 'string' || !value.id.trim()
    || typeof value.title !== 'string' || !value.title.trim()
    || typeof value.merchantName !== 'string' || !value.merchantName.trim()
    || typeof value.category !== 'string'
    || !categories.some((category) => category.id === value.category)
    || typeof value.bankId !== 'string'
    || !banks.some((bank) => bank.id === value.bankId)
    || !Array.isArray(value.eligibleCardIds)
    || value.eligibleCardIds.length === 0
    || !value.eligibleCardIds.every((id) => typeof id === 'string'
      && creditCards.some((card) => card.id === id && card.bankId === value.bankId))
    || !['PERCENTAGE', 'FLAT_LKR', 'INSTALLMENT_0_PERCENT', 'BOGO'].includes(String(value.discountType))
    || !isValidDateOnly(value.validUntil)
    || !Array.isArray(value.termsSummary)
    || value.termsSummary.length === 0
    || !value.termsSummary.every((term) => typeof term === 'string' && term.trim().length > 0)
    || !isOptionalNonNegativeNumber(value.discountPercentage)
    || !isOptionalNonNegativeNumber(value.flatDiscountLkr)
    || !isOptionalNonNegativeNumber(value.maxDiscountCapLkr)
    || !isOptionalNonNegativeNumber(value.minBillValueLkr)
    || !isValidIntegerList(value.installmentMonths, 1, 120)
    || !isValidIntegerList(value.validDaysOfWeek, 0, 6)
    || !isValidIntegerList(value.validDaysOfMonth, 1, 31)
    || (value.promoCode !== undefined && typeof value.promoCode !== 'string')) return false;

  if (value.discountPercentage !== undefined && value.discountPercentage !== null
    && (!isFiniteNumber(value.discountPercentage) || value.discountPercentage > 100)) return false;
  if (value.discountType === 'PERCENTAGE' && !isFiniteNumber(value.discountPercentage)) return false;
  if (value.discountType === 'FLAT_LKR' && !isFiniteNumber(value.flatDiscountLkr)) return false;
  return true;
};

const isValidTimestamp = (value: unknown): value is string =>
  typeof value === 'string' && Number.isFinite(Date.parse(value));

const isValidRefreshMetadata = (value: unknown): value is OfferCatalogRefreshMetadata =>
  isRecord(value)
  && (value.lastAttemptAt === null || isValidTimestamp(value.lastAttemptAt))
  && (value.lastSuccessfulRefreshAt === null || isValidTimestamp(value.lastSuccessfulRefreshAt))
  && (value.lastRefreshStatus === null
    || value.lastRefreshStatus === 'success'
    || value.lastRefreshStatus === 'failed');

const isValidOfferList = (value: unknown): value is CardOffer[] =>
  Array.isArray(value)
  && value.every(isCardOffer)
  && new Set(value.map((offer) => offer.id)).size === value.length;

const parseCatalog = (value: unknown): PersistedOfferCatalog | undefined => {
  if (!isRecord(value)) return undefined;
  const savedOffers = value.offers;
  if (value.schemaVersion !== OFFER_CATALOG_SCHEMA_VERSION
    || !isValidRefreshMetadata(value.refreshMetadata)
    || !(savedOffers === null || isValidOfferList(savedOffers))) return undefined;
  return {
    schemaVersion: OFFER_CATALOG_SCHEMA_VERSION,
    offers: savedOffers,
    refreshMetadata: value.refreshMetadata,
  };
};

export function createOfferRepository(initialStorage?: OfferCatalogStorage): OfferRepository {
  let storage = initialStorage;
  let catalogOffers = offers;
  let refreshMetadata = emptyRefreshMetadata();

  const persist = async (
    nextOffers: CardOffer[] | null,
    nextMetadata: OfferCatalogRefreshMetadata,
  ): Promise<void> => {
    if (!storage) throw new Error('Offer catalog storage has not been configured.');
    const snapshot: PersistedOfferCatalog = {
      schemaVersion: OFFER_CATALOG_SCHEMA_VERSION,
      offers: nextOffers,
      refreshMetadata: nextMetadata,
    };
    await storage.setItem(OFFER_CATALOG_STORAGE_KEY, JSON.stringify(snapshot));
    if (nextOffers !== null) catalogOffers = nextOffers;
    refreshMetadata = nextMetadata;
  };

  return {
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
    getRefreshMetadata() {
      return { ...refreshMetadata };
    },
    async initialize(catalogStorage) {
      if (catalogStorage) storage = catalogStorage;
      if (!storage) return;
      const serialized = await storage.getItem(OFFER_CATALOG_STORAGE_KEY);
      if (serialized === null) return;

      let rawCatalog: unknown;
      try {
        rawCatalog = JSON.parse(serialized) as unknown;
      } catch {
        await storage.removeItem(OFFER_CATALOG_STORAGE_KEY);
        return;
      }
      const parsed = parseCatalog(rawCatalog);
      if (!parsed) {
        await storage.removeItem(OFFER_CATALOG_STORAGE_KEY);
        return;
      }
      if (parsed.offers !== null) catalogOffers = parsed.offers;
      refreshMetadata = parsed.refreshMetadata;
    },
    async saveLiveCatalog(nextOffers, refreshedAt = new Date().toISOString()) {
      if (!isValidOfferList(nextOffers) || !isValidTimestamp(refreshedAt)) {
        throw new Error('Invalid live offer catalog.');
      }
      await persist(nextOffers, {
        lastAttemptAt: refreshedAt,
        lastSuccessfulRefreshAt: refreshedAt,
        lastRefreshStatus: 'success',
      });
    },
    async mergeLiveOffers(nextOffers, refreshedAt = new Date().toISOString()) {
      if (!isValidOfferList(nextOffers) || nextOffers.length === 0 || !isValidTimestamp(refreshedAt)) {
        throw new Error('Invalid live offer catalog.');
      }
      const mergedById = new Map(catalogOffers.map((offer) => [offer.id, offer]));
      nextOffers.forEach((offer) => mergedById.set(offer.id, offer));
      const mergedOffers = [...mergedById.values()];
      await persist(mergedOffers, {
        lastAttemptAt: refreshedAt,
        lastSuccessfulRefreshAt: refreshedAt,
        lastRefreshStatus: 'success',
      });
      return nextOffers.length;
    },
    async replaceOffersForBank(bankId, nextOffers, refreshedAt = new Date().toISOString()) {
      if (!banks.some((bank) => bank.id === bankId)
        || !isValidOfferList(nextOffers)
        || nextOffers.length === 0
        || nextOffers.some((offer) => offer.bankId !== bankId)
        || !isValidTimestamp(refreshedAt)) {
        throw new Error('Invalid bank offer catalog.');
      }
      const updatedOffers = [
        ...catalogOffers.filter((offer) => offer.bankId !== bankId),
        ...nextOffers,
      ];
      await persist(updatedOffers, {
        lastAttemptAt: refreshedAt,
        lastSuccessfulRefreshAt: refreshedAt,
        lastRefreshStatus: 'success',
      });
    },
    async recordRefreshFailure(attemptedAt = new Date().toISOString()) {
      if (!isValidTimestamp(attemptedAt)) throw new Error('Invalid refresh timestamp.');
      await persist(catalogOffers === offers ? null : catalogOffers, {
        ...refreshMetadata,
        lastAttemptAt: attemptedAt,
        lastRefreshStatus: 'failed',
      });
    },
  };
}

export const localOfferRepository = createOfferRepository();
