import { banks, categories, creditCards, offers } from '../data/seedData';
import type { Bank, CardOffer, CreditCard, OfferCategory } from '../types/models';

export const OFFER_CATALOG_STORAGE_KEY = 'offer-tracker-catalog';
export const OFFER_CATALOG_SCHEMA_VERSION = 1;

export interface OfferQuery {
  category?: OfferCategory;
  bankId?: string;
  search?: string;
}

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
  recordRefreshFailure(attemptedAt?: string): Promise<void>;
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidTimestamp(value: unknown): value is string {
  return typeof value === 'string' && Number.isFinite(Date.parse(value));
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isCardOffer(value: unknown): value is CardOffer {
  if (!isRecord(value)) return false;
  return typeof value.id === 'string'
    && value.id.length > 0
    && typeof value.title === 'string'
    && typeof value.merchantName === 'string'
    && typeof value.category === 'string'
    && categories.some((category) => category.id === value.category)
    && typeof value.bankId === 'string'
    && Array.isArray(value.eligibleCardIds)
    && value.eligibleCardIds.every((id) => typeof id === 'string')
    && ['PERCENTAGE', 'FLAT_LKR', 'INSTALLMENT_0_PERCENT', 'BOGO'].includes(String(value.discountType))
    && isValidTimestamp(value.validUntil)
    && Array.isArray(value.termsSummary)
    && value.termsSummary.every((term) => typeof term === 'string')
    && (value.discountPercentage === undefined || isFiniteNumber(value.discountPercentage))
    && (value.flatDiscountLkr === undefined || isFiniteNumber(value.flatDiscountLkr))
    && (value.maxDiscountCapLkr === undefined || value.maxDiscountCapLkr === null || isFiniteNumber(value.maxDiscountCapLkr))
    && (value.minBillValueLkr === undefined || value.minBillValueLkr === null || isFiniteNumber(value.minBillValueLkr))
    && (value.installmentMonths === undefined || (Array.isArray(value.installmentMonths)
      && value.installmentMonths.every(isFiniteNumber)))
    && (value.validDaysOfWeek === undefined || (Array.isArray(value.validDaysOfWeek)
      && value.validDaysOfWeek.every(isFiniteNumber)))
    && (value.validDaysOfMonth === undefined || (Array.isArray(value.validDaysOfMonth)
      && value.validDaysOfMonth.every(isFiniteNumber)))
    && (value.promoCode === undefined || typeof value.promoCode === 'string');
}

function isRefreshMetadata(value: unknown): value is OfferCatalogRefreshMetadata {
  if (!isRecord(value)) return false;
  return (value.lastAttemptAt === null || isValidTimestamp(value.lastAttemptAt))
    && (value.lastSuccessfulRefreshAt === null || isValidTimestamp(value.lastSuccessfulRefreshAt))
    && (value.lastRefreshStatus === null || value.lastRefreshStatus === 'success' || value.lastRefreshStatus === 'failed');
}

function parseCatalog(value: unknown): PersistedOfferCatalog | undefined {
  if (!isRecord(value)
    || value.schemaVersion !== OFFER_CATALOG_SCHEMA_VERSION
    || !isRefreshMetadata(value.refreshMetadata)
    || !(value.offers === null || (Array.isArray(value.offers) && value.offers.every(isCardOffer)))) {
    return undefined;
  }
  const savedOffers = value.offers as CardOffer[] | null;
  if (savedOffers && new Set(savedOffers.map((offer) => offer.id)).size !== savedOffers.length) return undefined;
  return {
    schemaVersion: OFFER_CATALOG_SCHEMA_VERSION,
    offers: savedOffers,
    refreshMetadata: value.refreshMetadata,
  };
}

export function createOfferRepository(initialStorage?: OfferCatalogStorage): OfferRepository {
  let storage = initialStorage;
  let catalogOffers = offers;
  let refreshMetadata = emptyRefreshMetadata();

  const persist = async (
    nextOffers: CardOffer[] | null,
    nextMetadata: OfferCatalogRefreshMetadata,
  ) => {
    if (!storage) throw new Error('Offer catalog storage has not been configured');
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
      try {
        const serialized = await storage.getItem(OFFER_CATALOG_STORAGE_KEY);
        if (serialized === null) return;
        const parsed = parseCatalog(JSON.parse(serialized) as unknown);
        if (!parsed) {
          await storage.removeItem(OFFER_CATALOG_STORAGE_KEY);
          return;
        }
        if (parsed.offers !== null) catalogOffers = parsed.offers;
        refreshMetadata = parsed.refreshMetadata;
      } catch {
        catalogOffers = offers;
        refreshMetadata = emptyRefreshMetadata();
      }
    },
    async saveLiveCatalog(nextOffers, refreshedAt = new Date().toISOString()) {
      if (!nextOffers.every(isCardOffer)
        || new Set(nextOffers.map((offer) => offer.id)).size !== nextOffers.length
        || !isValidTimestamp(refreshedAt)) {
        throw new Error('Invalid live offer catalog');
      }
      await persist(nextOffers, {
        lastAttemptAt: refreshedAt,
        lastSuccessfulRefreshAt: refreshedAt,
        lastRefreshStatus: 'success',
      });
    },
    async recordRefreshFailure(attemptedAt = new Date().toISOString()) {
      if (!isValidTimestamp(attemptedAt)) throw new Error('Invalid refresh timestamp');
      await persist(catalogOffers === offers ? null : catalogOffers, {
        ...refreshMetadata,
        lastAttemptAt: attemptedAt,
        lastRefreshStatus: 'failed',
      });
    },
  };
}

export const localOfferRepository = createOfferRepository();
