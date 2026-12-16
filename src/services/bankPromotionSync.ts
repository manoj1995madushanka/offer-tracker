import { banks, creditCards } from '../data/seedData';
import { usePromotionRefreshStore } from '../store/usePromotionRefreshStore';
import type { Bank, CardOffer, DiscountType, OfferCategory } from '../types/models';
import { localOfferRepository } from './offerRepository';

export interface BankPromotionSource {
  bankId: string;
  url: string;
}

export const bankPromotionSources: BankPromotionSource[] = [
  { bankId: 'commercial', url: 'https://www.combank.lk/rewards-promotions' },
  { bankId: 'sampath', url: 'https://www.sampath.lk/sampath-cards/credit-card-offer' },
  { bankId: 'hnb', url: 'https://www.hnb.lk/card-promotion' },
  { bankId: 'ntb', url: 'https://www.nationstrust.com/promotions' },
  { bankId: 'boc', url: 'https://www.boc.lk/personal-banking/card-offers' },
  { bankId: 'seylan', url: 'https://www.seylan.lk/promotions' },
  { bankId: 'dfcc', url: 'https://www.dfcc.lk/credit-card-offers' },
  { bankId: 'hsbc', url: 'https://www.hsbc.bank.in/credit-cards/offers/' },
  { bankId: 'ndb', url: 'https://www.ndbbank.com/cards/card-offers' },
];

const requestTimeoutMs = 10_000;
const maxConcurrentSources = 3;
const lastRequestByHost = new Map<string, number>();

export type FetchPage = (url: string, signal: AbortSignal) => Promise<Response>;
export type OfferExtractor = (input: {
  bank: Bank;
  sourceUrl: string;
  html: string;
}) => Promise<unknown>;

export interface BankOfferWriter {
  replaceOffersForBank(bankId: string, offers: CardOffer[]): Promise<void>;
}

export interface BankPromotionSyncDependencies {
  isSourcePermitted: (source: BankPromotionSource) => boolean | Promise<boolean>;
  extractOffers: OfferExtractor;
  fetchPage?: FetchPage;
  repository?: BankOfferWriter;
  sources?: BankPromotionSource[];
  concurrency?: number;
  timeoutMs?: number;
}

export interface BankRefreshFailure {
  bankId: string;
  bankName: string;
  stage: 'policy' | 'robots' | 'fetch' | 'extract' | 'validate' | 'save';
  message: string;
}

export interface BankPromotionSyncResult {
  refreshedBankIds: string[];
  failures: BankRefreshFailure[];
}

let configuredDependencies: BankPromotionSyncDependencies | undefined;

export const configureBankPromotionSync = (dependencies: BankPromotionSyncDependencies): void => {
  configuredDependencies = dependencies;
};

export const refreshConfiguredBankPromotions = async (): Promise<BankPromotionSyncResult | undefined> =>
  configuredDependencies ? refreshBankPromotions(configuredDependencies) : undefined;

class RefreshError extends Error {
  constructor(
    readonly stage: BankRefreshFailure['stage'],
    message: string,
  ) {
    super(message);
  }
}

interface RobotsRules {
  paths: { path: string; allow: boolean }[];
  crawlDelayMs: number;
}

const parseRobotsRules = (robotsTxt: string): RobotsRules => {
  const groups: { agents: string[]; rules: RobotsRules['paths']; crawlDelayMs: number }[] = [];
  let group: (typeof groups)[number] | undefined;

  for (const rawLine of robotsTxt.split(/\r?\n/)) {
    const line = rawLine.split('#', 1)[0].trim();
    const separator = line.indexOf(':');
    if (!line || separator < 0) continue;

    const directive = line.slice(0, separator).trim().toLowerCase();
    const value = line.slice(separator + 1).trim();
    if (directive === 'user-agent') {
      if (!group || group.rules.length || group.crawlDelayMs > 0) {
        group = { agents: [], rules: [], crawlDelayMs: 0 };
        groups.push(group);
      }
      group.agents.push(value.toLowerCase());
    } else if (group && directive === 'disallow' && value) {
      group.rules.push({ path: value, allow: false });
    } else if (group && directive === 'allow' && value) {
      group.rules.push({ path: value, allow: true });
    } else if (group && directive === 'crawl-delay') {
      const seconds = Number(value);
      if (Number.isFinite(seconds) && seconds >= 0) group.crawlDelayMs = seconds * 1000;
    }
  }

  const matchingGroups = groups.filter((item) => item.agents.includes('*'));
  return {
    paths: matchingGroups.flatMap((item) => item.rules),
    crawlDelayMs: Math.max(0, ...matchingGroups.map((item) => item.crawlDelayMs)),
  };
};

const isAllowedByRobots = (path: string, rules: RobotsRules['paths']): boolean => {
  const matches = rules.map((rule) => {
    const endAnchored = rule.path.endsWith('$');
    const pattern = endAnchored ? rule.path.slice(0, -1) : rule.path;
    const regex = new RegExp(`^${pattern.split('*').map((part) =>
      part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*')}${endAnchored ? '$' : ''}`);
    return { ...rule, specificity: pattern.replaceAll('*', '').length, matches: regex.test(path) };
  })
    .filter((rule) => rule.matches)
    .sort((left, right) => right.specificity - left.specificity || Number(right.allow) - Number(left.allow));
  return matches.length === 0 || matches[0].allow;
};

const waitForHost = async (host: string, delayMs: number, signal: AbortSignal): Promise<void> => {
  const waitMs = Math.max(0, (lastRequestByHost.get(host) ?? 0) + delayMs - Date.now());
  if (waitMs) {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        signal.removeEventListener('abort', onAbort);
        resolve();
      }, waitMs);
      const onAbort = () => {
        clearTimeout(timer);
        reject(new Error('Source request timed out.'));
      };
      signal.addEventListener('abort', onAbort, { once: true });
      if (signal.aborted) onAbort();
    });
  }
  lastRequestByHost.set(host, Date.now());
};

const fetchHtmlRespectingRobots = async (
  sourceUrl: string,
  fetchPage: FetchPage,
  timeoutMs: number,
): Promise<string> => {
  const source = new URL(sourceUrl);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const robotsUrl = `${source.origin}/robots.txt`;
    let robotsResponse: Response;
    try {
      robotsResponse = await fetchPage(robotsUrl, controller.signal);
    } catch (error) {
      throw new RefreshError('robots', error instanceof Error ? error.message : 'Robots policy could not be checked.');
    }
    if (robotsResponse.status === 404) {
      return await fetchPageAfterRobots(source, fetchPage, controller.signal, { paths: [], crawlDelayMs: 0 });
    }
    if (!robotsResponse.ok) {
      throw new RefreshError('robots', `Robots policy request returned HTTP ${robotsResponse.status}.`);
    }

    let rules: RobotsRules;
    try {
      rules = parseRobotsRules(await robotsResponse.text());
    } catch (error) {
      throw new RefreshError('robots', error instanceof Error ? error.message : 'Robots policy could not be read.');
    }
    return await fetchPageAfterRobots(source, fetchPage, controller.signal, rules);
  } finally {
    clearTimeout(timeout);
  }
};

const fetchPageAfterRobots = async (
  source: URL,
  fetchPage: FetchPage,
  signal: AbortSignal,
  rules: RobotsRules,
): Promise<string> => {
  if (!isAllowedByRobots(`${source.pathname}${source.search}`, rules.paths)) {
    throw new RefreshError('robots', 'The source path is disallowed by robots.txt.');
  }
  try {
    await waitForHost(source.host, rules.crawlDelayMs, signal);
  } catch (error) {
    throw new RefreshError('fetch', error instanceof Error ? error.message : 'Source request timed out.');
  }
  let pageResponse: Response;
  try {
    pageResponse = await fetchPage(source.href, signal);
  } catch (error) {
    throw new RefreshError('fetch', error instanceof Error ? error.message : 'Source request failed.');
  }
  if (!pageResponse.ok) {
    throw new RefreshError('fetch', `Source request returned HTTP ${pageResponse.status}.`);
  }
  try {
    return await pageResponse.text();
  } catch (error) {
    throw new RefreshError('fetch', error instanceof Error ? error.message : 'Source response could not be read.');
  }
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isFiniteOptionalNumber = (value: unknown, min = 0): boolean =>
  value === undefined || value === null || (typeof value === 'number' && Number.isFinite(value) && value >= min);

const validNumberArray = (value: unknown, min: number, max: number): boolean =>
  value === undefined || (Array.isArray(value)
    && value.every((item) => typeof item === 'number' && Number.isInteger(item) && item >= min && item <= max));

const validateOffers = (value: unknown, bankId: string): CardOffer[] => {
  const categories: OfferCategory[] = [
    'DINING', 'GROCERIES', 'ONLINE_SHOPPING', 'FASHION_RETAIL', 'TRAVEL_HOTELS',
    'HEALTH_WELLNESS', 'ELECTRONICS_EPP', 'AUTOMOTIVE_FUEL',
  ];
  const discountTypes: DiscountType[] = ['PERCENTAGE', 'FLAT_LKR', 'INSTALLMENT_0_PERCENT', 'BOGO'];
  const bankCardIds = new Set(creditCards.filter((card) => card.bankId === bankId).map((card) => card.id));
  if (!Array.isArray(value) || value.length === 0) {
    throw new Error('Extraction did not produce any offers.');
  }

  const ids = new Set<string>();
  const offers = value.map((item): CardOffer => {
    if (!isRecord(item)
      || typeof item.id !== 'string' || !item.id.trim() || ids.has(item.id)
      || typeof item.title !== 'string' || !item.title.trim()
      || typeof item.merchantName !== 'string' || !item.merchantName.trim()
      || item.bankId !== bankId
      || !categories.includes(item.category as OfferCategory)
      || !discountTypes.includes(item.discountType as DiscountType)
      || !Array.isArray(item.eligibleCardIds) || item.eligibleCardIds.length === 0
      || !item.eligibleCardIds.every((id) => typeof id === 'string' && bankCardIds.has(id))
      || !Array.isArray(item.termsSummary) || item.termsSummary.length === 0
      || !item.termsSummary.every((term) => typeof term === 'string')
      || typeof item.validUntil !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(item.validUntil)
      || !Number.isFinite(Date.parse(`${item.validUntil}T00:00:00Z`))
      || new Date(`${item.validUntil}T00:00:00Z`).toISOString().slice(0, 10) !== item.validUntil
      || (item.promoCode !== undefined && typeof item.promoCode !== 'string')
      || !isFiniteOptionalNumber(item.discountPercentage)
      || !isFiniteOptionalNumber(item.flatDiscountLkr)
      || !isFiniteOptionalNumber(item.maxDiscountCapLkr)
      || !isFiniteOptionalNumber(item.minBillValueLkr)
      || !validNumberArray(item.installmentMonths, 1, 120)
      || !validNumberArray(item.validDaysOfWeek, 0, 6)
      || !validNumberArray(item.validDaysOfMonth, 1, 31)
      || (item.discountType === 'PERCENTAGE'
        && (typeof item.discountPercentage !== 'number' || item.discountPercentage > 100))
      || (item.discountType === 'FLAT_LKR' && typeof item.flatDiscountLkr !== 'number')) {
      throw new Error('Extraction returned an offer outside the validated offer format.');
    }
    ids.add(item.id);
    return item as unknown as CardOffer;
  });
  return offers;
};

export const refreshBankPromotions = async (
  dependencies: BankPromotionSyncDependencies,
): Promise<BankPromotionSyncResult> => {
  const fetchPage = dependencies.fetchPage ?? (async (url, signal) =>
    fetch(url, { signal, redirect: 'manual' }));
  const repository = dependencies.repository ?? localOfferRepository;
  const sources = dependencies.sources ?? bankPromotionSources;
  const concurrency = Math.max(1, Math.min(maxConcurrentSources, Math.floor(dependencies.concurrency ?? maxConcurrentSources)));
  const timeoutMs = Math.max(1, dependencies.timeoutMs ?? requestTimeoutMs);
  const bankById = new Map(banks.map((bank) => [bank.id, bank]));
  const refreshedBankIds: string[] = [];
  const failures: BankRefreshFailure[] = [];
  let nextIndex = 0;

  const worker = async (): Promise<void> => {
    while (nextIndex < sources.length) {
      const source = sources[nextIndex++];
      const bank = bankById.get(source.bankId);
      if (!bank) continue;
      try {
        let isPermitted: boolean;
        try {
          isPermitted = await dependencies.isSourcePermitted(source);
        } catch (error) {
          throw new RefreshError('policy', error instanceof Error ? error.message : 'Source terms could not be checked.');
        }
        if (!isPermitted) {
          throw new RefreshError('policy', 'Source terms or access policy do not permit fetching.');
        }
        const html = await fetchHtmlRespectingRobots(source.url, fetchPage, timeoutMs);
        let extracted: unknown;
        try {
          extracted = await dependencies.extractOffers({ bank, sourceUrl: source.url, html });
        } catch (error) {
          throw new RefreshError('extract', error instanceof Error ? error.message : 'Offer extraction failed.');
        }

        let validOffers: CardOffer[];
        try {
          validOffers = validateOffers(extracted, bank.id);
        } catch (error) {
          throw new RefreshError('validate', error instanceof Error ? error.message : 'Extracted offers are invalid.');
        }
        try {
          await repository.replaceOffersForBank(bank.id, validOffers);
        } catch (error) {
          throw new RefreshError('save', error instanceof Error ? error.message : 'Offers could not be saved.');
        }
        refreshedBankIds.push(bank.id);
      } catch (error) {
        const failure = error instanceof RefreshError
          ? error
          : new RefreshError('fetch', error instanceof Error ? error.message : 'Source refresh failed.');
        failures.push({
          bankId: bank.id,
          bankName: bank.name,
          stage: failure.stage,
          message: failure.message,
        });
      }
    }
  };

  await Promise.all(Array.from({ length: Math.min(concurrency, sources.length) }, () => worker()));
  usePromotionRefreshStore.getState().setFailures(failures);
  return { refreshedBankIds, failures };
};
