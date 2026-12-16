import { banks } from '../data/seedData';
import { AiOfferError, extractOffers, type AiProvider } from './aiOfferExtractor';
import {
  localOfferRepository,
  type OfferRepository,
} from './offerRepository';
import { useOfferCatalogStore } from '../store/useOfferCatalogStore';
import { usePromotionRefreshStore, type BankRefreshFailure, type BankRefreshStage } from '../store/usePromotionRefreshStore';
import type { CardOffer } from '../types/models';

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

export type FetchBankPage = (url: string, signal: AbortSignal) => Promise<Response>;
export type BankOfferExtractor = (input: {
  provider: AiProvider;
  apiKey: string;
  bankId: string;
  sourceUrl: string;
  pageContent: string;
}) => Promise<CardOffer[]>;

export interface BankPromotionSyncDependencies {
  getApiKey: (provider: AiProvider) => Promise<string | null>;
  isSourcePermitted: (source: BankPromotionSource) => boolean | Promise<boolean>;
  extractOffers: BankOfferExtractor;
  repository: Pick<OfferRepository, 'replaceOffersForBank' | 'recordRefreshFailure'>;
  fetchPage: FetchBankPage;
  sources: BankPromotionSource[];
  concurrency: number;
  timeoutMs: number;
  minimumHostIntervalMs: number;
}

export interface BankPromotionSyncResult {
  refreshedBankIds: string[];
  failures: BankRefreshFailure[];
  refreshedAt: string;
}

export interface RobotsRules {
  paths: { path: string; allow: boolean }[];
  crawlDelayMs: number;
}

export interface RefreshBankPromotionsOptions {
  provider: AiProvider;
  isSourcePermitted: (source: BankPromotionSource) => boolean | Promise<boolean>;
  fetchPage?: FetchBankPage;
  sources?: BankPromotionSource[];
  concurrency?: number;
  timeoutMs?: number;
  minimumHostIntervalMs?: number;
  dependencies?: Partial<BankPromotionSyncDependencies>;
}

const requestTimeoutMs = 15_000;
const maxPageCharacters = 2_000_000;
const maxConcurrentSources = 3;
const minimumHostIntervalMs = 1_000;
const lastRequestByHost = new Map<string, number>();

class RefreshError extends Error {
  constructor(
    readonly stage: BankRefreshStage,
    message: string,
  ) {
    super(message);
    this.name = 'RefreshError';
  }
}

export function parseRobotsRules(robotsTxt: string): RobotsRules {
  const groups: { agents: string[]; paths: RobotsRules['paths']; crawlDelayMs: number; hasRules: boolean }[] = [];
  let group: (typeof groups)[number] | undefined;

  for (const rawLine of robotsTxt.split(/\r?\n/)) {
    const line = rawLine.split('#', 1)[0].trim();
    const separator = line.indexOf(':');
    if (!line || separator < 0) continue;

    const directive = line.slice(0, separator).trim().toLowerCase();
    const value = line.slice(separator + 1).trim();
    if (directive === 'user-agent') {
      if (!group || group.hasRules) {
        group = { agents: [], paths: [], crawlDelayMs: 0, hasRules: false };
        groups.push(group);
      }
      group.agents.push(value.toLowerCase());
    } else if (group && (directive === 'allow' || directive === 'disallow')) {
      group.hasRules = true;
      if (value) group.paths.push({ path: value, allow: directive === 'allow' });
    } else if (group && directive === 'crawl-delay') {
      group.hasRules = true;
      const seconds = Number(value);
      if (Number.isFinite(seconds) && seconds >= 0) group.crawlDelayMs = seconds * 1000;
    }
  }

  const matchingGroups = groups.filter((item) => item.agents.includes('*'));
  return {
    paths: matchingGroups.flatMap((item) => item.paths),
    crawlDelayMs: Math.max(0, ...matchingGroups.map((item) => item.crawlDelayMs)),
  };
}

export function isAllowedByRobots(path: string, rules: RobotsRules['paths']): boolean {
  const matches = rules.flatMap((rule) => {
    const endAnchored = rule.path.endsWith('$');
    const pathPattern = endAnchored ? rule.path.slice(0, -1) : rule.path;
    const pattern = pathPattern.split('*')
      .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .join('.*');
    const regex = new RegExp(`^${pattern}${endAnchored ? '$' : ''}`);
    return regex.test(path)
      ? [{ ...rule, specificity: pathPattern.replaceAll('*', '').length }]
      : [];
  }).sort((left, right) =>
    right.specificity - left.specificity || Number(right.allow) - Number(left.allow));
  return matches.length === 0 || matches[0].allow;
}

function waitForHost(host: string, delayMs: number, signal: AbortSignal): Promise<void> {
  const waitMs = Math.max(
    0,
    (lastRequestByHost.get(host) ?? 0) + delayMs - Date.now(),
  );
  if (waitMs === 0) {
    lastRequestByHost.set(host, Date.now());
    return Promise.resolve();
  }
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      lastRequestByHost.set(host, Date.now());
      resolve();
    }, waitMs);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new RefreshError('fetch', 'The bank page request timed out.'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
    if (signal.aborted) onAbort();
  });
}

async function readRobotsRules(
  source: URL,
  fetchPage: FetchBankPage,
  signal: AbortSignal,
): Promise<RobotsRules> {
  let response: Response;
  try {
    response = await fetchPage(new URL('/robots.txt', source.origin).href, signal);
  } catch {
    throw new RefreshError('robots', 'Could not verify the site robots policy; this source was skipped.');
  }
  if (response.status === 404) return { paths: [], crawlDelayMs: 0 };
  if (!response.ok) {
    throw new RefreshError('robots', `Robots policy request returned HTTP ${response.status}; this source was skipped.`);
  }
  let text: string;
  try {
    text = await response.text();
  } catch {
    throw new RefreshError('robots', 'Could not read the site robots policy; this source was skipped.');
  }
  if (text.length > 500_000) {
    throw new RefreshError('robots', 'The site robots policy was unexpectedly large; this source was skipped.');
  }
  return parseRobotsRules(text);
}

async function fetchHtmlRespectingRobots(
  sourceUrl: string,
  fetchPage: FetchBankPage,
  timeoutMs: number,
  minHostIntervalMs: number,
): Promise<string> {
  let source: URL;
  try {
    source = new URL(sourceUrl);
  } catch {
    throw new RefreshError('policy', 'The configured source URL is invalid.');
  }
  if (source.protocol !== 'https:') {
    throw new RefreshError('policy', 'Bank sources must use HTTPS.');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const robots = await readRobotsRules(source, fetchPage, controller.signal);
    const sourcePath = `${source.pathname}${source.search}`;
    if (!isAllowedByRobots(sourcePath, robots.paths)) {
      throw new RefreshError('robots', 'This source path is disallowed by robots.txt.');
    }
    try {
      await waitForHost(source.host, Math.max(robots.crawlDelayMs, minHostIntervalMs), controller.signal);
    } catch (error) {
      if (error instanceof RefreshError) throw error;
      throw new RefreshError('fetch', 'The bank page request timed out.');
    }

    let response: Response;
    try {
      response = await fetchPage(source.href, controller.signal);
    } catch {
      if (controller.signal.aborted) throw new RefreshError('fetch', 'The bank page request timed out.');
      throw new RefreshError('fetch', 'Could not fetch the bank page. The site may block app-based requests.');
    }
    if (response.status >= 300 && response.status < 400) {
      throw new RefreshError('fetch', 'The bank page redirected; redirects are not followed for safety.');
    }
    if (!response.ok) {
      throw new RefreshError('fetch', `Bank page request returned HTTP ${response.status}.`);
    }
    const contentLength = Number(response.headers.get('content-length'));
    if (Number.isFinite(contentLength) && contentLength > maxPageCharacters) {
      throw new RefreshError('fetch', 'The bank page response is too large to process.');
    }
    let html: string;
    try {
      html = await response.text();
    } catch {
      throw new RefreshError('fetch', 'Could not read the bank page response.');
    }
    if (html.length > maxPageCharacters) {
      throw new RefreshError('fetch', 'The bank page response is too large to process.');
    }
    return html;
  } finally {
    clearTimeout(timeout);
  }
}

const createDefaultDependencies = (
  options: RefreshBankPromotionsOptions,
): BankPromotionSyncDependencies => {
  const overrides = options.dependencies ?? {};
  return {
    getApiKey: overrides.getApiKey ?? (async (provider) => {
      const { getProviderKey } = await import('./aiProviderKeyStore');
      return getProviderKey(provider);
    }),
    isSourcePermitted: overrides.isSourcePermitted ?? options.isSourcePermitted,
    extractOffers: overrides.extractOffers ?? (async ({ provider, apiKey, bankId, sourceUrl, pageContent }) =>
      extractOffers({ provider, apiKey, bankId, sourceUrl, pageContent })),
    repository: overrides.repository ?? localOfferRepository,
    fetchPage: overrides.fetchPage ?? options.fetchPage ?? ((url, signal) =>
      fetch(url, { signal, redirect: 'manual' })),
    sources: overrides.sources ?? options.sources ?? bankPromotionSources,
    concurrency: overrides.concurrency ?? options.concurrency ?? maxConcurrentSources,
    timeoutMs: overrides.timeoutMs ?? options.timeoutMs ?? requestTimeoutMs,
    minimumHostIntervalMs: overrides.minimumHostIntervalMs
      ?? options.minimumHostIntervalMs
      ?? minimumHostIntervalMs,
  };
};

export async function refreshBankPromotions(
  options: RefreshBankPromotionsOptions,
): Promise<BankPromotionSyncResult> {
  const dependencies = createDefaultDependencies(options);
  const sources = dependencies.sources;
  const concurrency = Number.isFinite(dependencies.concurrency)
    ? Math.max(1, Math.min(maxConcurrentSources, Math.floor(dependencies.concurrency)))
    : maxConcurrentSources;
  const timeoutMs = Number.isFinite(dependencies.timeoutMs)
    ? Math.max(1, Math.min(60_000, dependencies.timeoutMs))
    : requestTimeoutMs;
  const minHostIntervalMs = Number.isFinite(dependencies.minimumHostIntervalMs)
    ? Math.max(0, dependencies.minimumHostIntervalMs)
    : minimumHostIntervalMs;
  const refreshedAt = new Date().toISOString();
  const refreshedBankIds: string[] = [];
  const failures: BankRefreshFailure[] = [];

  let apiKey: string | null;
  let apiKeyReadFailed = false;
  try {
    apiKey = await dependencies.getApiKey(options.provider);
  } catch {
    apiKey = null;
    apiKeyReadFailed = true;
  }
  if (!apiKey?.trim()) {
    for (const source of sources) {
      const bank = banks.find((candidate) => candidate.id === source.bankId);
      if (!bank) continue;
      failures.push({
        bankId: bank.id,
        bankName: bank.name,
        stage: 'provider',
        message: apiKeyReadFailed
          ? 'Could not read the saved API key from secure storage.'
          : 'Configure and save an API key for the selected AI provider before refreshing.',
      });
    }
    await dependencies.repository.recordRefreshFailure(refreshedAt);
    usePromotionRefreshStore.getState().setRefreshResult(failures, refreshedAt);
    return { refreshedBankIds, failures, refreshedAt };
  }

  let cursor = 0;
  const worker = async (): Promise<void> => {
    while (cursor < sources.length) {
      const source = sources[cursor++];
      const bank = banks.find((candidate) => candidate.id === source.bankId);
      if (!bank) {
        failures.push({
          bankId: source.bankId,
          bankName: source.bankId,
          stage: 'policy',
          message: 'The configured source does not match a supported bank.',
        });
        continue;
      }

      let stage: BankRefreshStage = 'policy';
      try {
        if (!await dependencies.isSourcePermitted(source)) {
          throw new RefreshError('policy', 'The configured source is not permitted for fetching.');
        }
        stage = 'robots';
        const html = await fetchHtmlRespectingRobots(
          source.url,
          dependencies.fetchPage,
          timeoutMs,
          minHostIntervalMs,
        );
        stage = 'provider';
        let extracted: CardOffer[];
        try {
          extracted = await dependencies.extractOffers({
            provider: options.provider,
            apiKey,
            bankId: bank.id,
            sourceUrl: source.url,
            pageContent: html,
          });
        } catch (error) {
          if (error instanceof AiOfferError && error.code === 'invalid-output') {
            throw new RefreshError('validate', error.message);
          }
          throw new RefreshError('provider', error instanceof Error
            ? error.message
            : 'Offer extraction failed.');
        }
        stage = 'validate';
        if (!Array.isArray(extracted) || extracted.length === 0
          || extracted.some((offer) => offer.bankId !== bank.id)) {
          throw new RefreshError('validate', 'The AI provider returned no valid offers for this bank.');
        }
        stage = 'save';
        await dependencies.repository.replaceOffersForBank(bank.id, extracted);
        refreshedBankIds.push(bank.id);
      } catch (error) {
        failures.push({
          bankId: bank.id,
          bankName: bank.name,
          stage: error instanceof RefreshError ? error.stage : stage,
          message: error instanceof Error ? error.message : 'The bank offers could not be refreshed.',
        });
      }
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(concurrency, sources.length) }, () => worker()),
  );
  if (refreshedBankIds.length === 0) {
    await dependencies.repository.recordRefreshFailure(refreshedAt);
  }
  const sourceOrder = new Map(sources.map((source, index) => [source.bankId, index]));
  failures.sort((left, right) =>
    (sourceOrder.get(left.bankId) ?? Number.MAX_SAFE_INTEGER)
    - (sourceOrder.get(right.bankId) ?? Number.MAX_SAFE_INTEGER));
  useOfferCatalogStore.getState().syncFromRepository();
  usePromotionRefreshStore.getState().setRefreshResult(failures, refreshedAt);
  return { refreshedBankIds, failures, refreshedAt };
}
