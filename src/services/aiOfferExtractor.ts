import { banks, creditCards } from '../data/seedData';
import type { CardOffer, DiscountType, OfferCategory } from '../types/models';

export type AiProvider = 'openai' | 'claude' | 'gemini';

export type AiOfferErrorCode =
  | 'missing-key'
  | 'invalid-input'
  | 'rate-limit'
  | 'provider'
  | 'invalid-output';

export class AiOfferError extends Error {
  constructor(
    readonly code: AiOfferErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'AiOfferError';
  }
}

const providerNames: Record<AiProvider, string> = {
  openai: 'OpenAI',
  claude: 'Claude',
  gemini: 'Gemini',
};

const providerInstructions = [
  'Extract bank card promotions from the supplied page text.',
  'Return only a JSON object with an "offers" array matching the CardOffer fields.',
  'Use only these category values: DINING, GROCERIES, ONLINE_SHOPPING, FASHION_RETAIL, TRAVEL_HOTELS, HEALTH_WELLNESS, ELECTRONICS_EPP, AUTOMOTIVE_FUEL.',
  'Use only these discountType values: PERCENTAGE, FLAT_LKR, INSTALLMENT_0_PERCENT, BOGO.',
  `Use bank ids and card ids from this list: ${JSON.stringify({
    banks: banks.map(({ id, name }) => ({ id, name })),
    cards: creditCards.map(({ id, bankId, name }) => ({ id, bankId, name })),
  })}.`,
  'Include id, title, merchantName, category, bankId, eligibleCardIds, discountType, validUntil (YYYY-MM-DD), and termsSummary for each offer.',
  'Include applicable numeric discount fields, validDaysOfWeek (0-6), validDaysOfMonth (1-31), installmentMonths, and promoCode when present.',
  'Do not infer missing dates, discount values, eligibility, or terms. Exclude offers that lack required facts.',
].join(' ');

const fail = (code: AiOfferErrorCode, message: string): never => {
  throw new AiOfferError(code, message);
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const stringField = (
  value: unknown,
  name: string,
  maxLength: number,
): string => {
  if (typeof value !== 'string') return fail('invalid-output', `Offer output has an invalid ${name}.`);
  const result = value.trim();
  if (!result || result.length > maxLength) {
    return fail('invalid-output', `Offer output has an invalid ${name}.`);
  }
  return result;
};

const optionalAmount = (
  value: unknown,
  name: string,
): number | null | undefined => {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return fail('invalid-output', `Offer output has an invalid ${name}.`);
  }
  return value;
};

const stringList = (value: unknown, name: string, maxItems: number): string[] => {
  if (!Array.isArray(value) || value.length === 0 || value.length > maxItems) {
    return fail('invalid-output', `Offer output has an invalid ${name}.`);
  }
  return value.map((item) => stringField(item, name, 500));
};

const boundedIntegerList = (
  value: unknown,
  name: string,
  maxValue: number,
  maxItems: number,
): number[] | undefined => {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || value.length === 0 || value.length > maxItems) {
    return fail('invalid-output', `Offer output has invalid ${name}.`);
  }
  const result = value.map((item) => {
    if (typeof item !== 'number' || !Number.isInteger(item) || item < 0 || item > maxValue) {
      return fail('invalid-output', `Offer output has invalid ${name}.`);
    }
    return item;
  });
  if (new Set(result).size !== result.length) {
    return fail('invalid-output', `Offer output has invalid ${name}.`);
  }
  return result;
};

const categories: OfferCategory[] = [
  'DINING',
  'GROCERIES',
  'ONLINE_SHOPPING',
  'FASHION_RETAIL',
  'TRAVEL_HOTELS',
  'HEALTH_WELLNESS',
  'ELECTRONICS_EPP',
  'AUTOMOTIVE_FUEL',
];

const discountTypes: DiscountType[] = [
  'PERCENTAGE',
  'FLAT_LKR',
  'INSTALLMENT_0_PERCENT',
  'BOGO',
];

const normalizeOffer = (value: unknown): CardOffer => {
  if (!isRecord(value)) return fail('invalid-output', 'The provider returned an invalid offer.');

  const id = stringField(value.id, 'id', 100)
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!id || id.length > 80) return fail('invalid-output', 'Offer output has an invalid id.');

  const category = stringField(value.category, 'category', 40).toUpperCase() as OfferCategory;
  const discountType = stringField(value.discountType, 'discount type', 40).toUpperCase() as DiscountType;
  if (!categories.includes(category) || !discountTypes.includes(discountType)) {
    return fail('invalid-output', 'The provider returned an unsupported offer category or discount type.');
  }

  const bankId = stringField(value.bankId, 'bank', 80);
  if (!banks.some((bank) => bank.id === bankId)) {
    return fail('invalid-output', 'The provider returned an unsupported bank.');
  }

  const eligibleCardIds = stringList(value.eligibleCardIds, 'eligible cards', 30);
  if (new Set(eligibleCardIds).size !== eligibleCardIds.length
    || eligibleCardIds.some((cardId) =>
    !creditCards.some((card) => card.id === cardId && card.bankId === bankId))) {
    return fail('invalid-output', 'The provider returned cards that do not match the selected bank.');
  }

  const validUntil = stringField(value.validUntil, 'valid-until date', 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(validUntil)
    || Number.isNaN(Date.parse(`${validUntil}T00:00:00Z`))
    || new Date(`${validUntil}T00:00:00Z`).toISOString().slice(0, 10) !== validUntil) {
    return fail('invalid-output', 'The provider returned an invalid valid-until date.');
  }

  const termsSummary = stringList(value.termsSummary, 'terms', 20);
  const discountPercentage = optionalAmount(value.discountPercentage, 'percentage discount');
  const flatDiscountLkr = optionalAmount(value.flatDiscountLkr, 'flat discount');
  const maxDiscountCapLkr = optionalAmount(value.maxDiscountCapLkr, 'maximum discount');
  const minBillValueLkr = optionalAmount(value.minBillValueLkr, 'minimum bill value');
  if (discountPercentage === null || flatDiscountLkr === null) {
    return fail('invalid-output', 'The provider returned an invalid discount value.');
  }
  if (discountPercentage !== undefined && (discountPercentage <= 0 || discountPercentage > 100)) {
    return fail('invalid-output', 'The provider returned an invalid percentage discount.');
  }
  if (discountType === 'PERCENTAGE' && discountPercentage === undefined) {
    return fail('invalid-output', 'The provider omitted a percentage discount.');
  }
  if (discountType === 'FLAT_LKR' && (!flatDiscountLkr || flatDiscountLkr <= 0)) {
    return fail('invalid-output', 'The provider omitted a flat discount.');
  }

  const installmentMonths = boundedIntegerList(value.installmentMonths, 'installment months', 60, 60);
  if (installmentMonths?.some((month) => month < 1)) {
    return fail('invalid-output', 'The provider returned invalid installment months.');
  }
  const validDaysOfWeek = boundedIntegerList(value.validDaysOfWeek, 'weekdays', 6, 7);
  const validDaysOfMonth = boundedIntegerList(value.validDaysOfMonth, 'days of month', 31, 31);
  if (validDaysOfMonth?.some((day) => day < 1)) {
    return fail('invalid-output', 'The provider returned invalid days of month.');
  }

  const promoCode = value.promoCode === undefined
    ? undefined
    : stringField(value.promoCode, 'promo code', 100);

  return {
    id,
    title: stringField(value.title, 'title', 160),
    merchantName: stringField(value.merchantName, 'merchant name', 120),
    category,
    bankId,
    eligibleCardIds,
    discountType,
    ...(discountPercentage !== undefined ? { discountPercentage } : {}),
    ...(flatDiscountLkr !== undefined ? { flatDiscountLkr } : {}),
    ...(maxDiscountCapLkr !== undefined ? { maxDiscountCapLkr } : {}),
    ...(minBillValueLkr !== undefined ? { minBillValueLkr } : {}),
    ...(installmentMonths ? { installmentMonths } : {}),
    ...(validDaysOfWeek ? { validDaysOfWeek } : {}),
    ...(validDaysOfMonth ? { validDaysOfMonth } : {}),
    validUntil,
    ...(promoCode ? { promoCode } : {}),
    termsSummary,
  };
};

export const normalizeOffers = (text: string): CardOffer[] => {
  if (text.length > 200000) {
    return fail('invalid-output', 'The provider returned offer data that was too large to process.');
  }
  let parsed: unknown;
  try {
    const jsonText = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
    parsed = JSON.parse(jsonText);
  } catch {
    return fail('invalid-output', 'The provider returned unreadable offer data.');
  }

  const rawOffers = Array.isArray(parsed)
    ? parsed
    : isRecord(parsed) && Array.isArray(parsed.offers)
      ? parsed.offers
      : undefined;
  if (!rawOffers || rawOffers.length === 0 || rawOffers.length > 100) {
    return fail('invalid-output', 'The provider did not return a usable list of offers.');
  }

  const result = rawOffers.map(normalizeOffer);
  if (new Set(result.map((offer) => offer.id)).size !== result.length) {
    return fail('invalid-output', 'The provider returned duplicate offer ids.');
  }
  return result;
};

const requestDetails = (
  provider: AiProvider,
  apiKey: string,
  pageContent: string,
): { url: string; headers: Record<string, string>; body: unknown } => {
  const prompt = `${providerInstructions}\n\nPage content:\n${pageContent}`;
  if (provider === 'openai') {
    return {
      url: 'https://api.openai.com/v1/chat/completions',
      headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
      body: {
        model: 'gpt-4o-mini',
        response_format: { type: 'json_object' },
        messages: [{ role: 'user', content: prompt }],
      },
    };
  }
  if (provider === 'claude') {
    return {
      url: 'https://api.anthropic.com/v1/messages',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: {
        model: 'claude-3-5-haiku-latest',
        max_tokens: 4096,
        system: providerInstructions,
        messages: [{ role: 'user', content: `Page content:\n${pageContent}` }],
      },
    };
  }
  return {
    url: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json' },
    },
  };
};

const getResponseText = (provider: AiProvider, payload: unknown): string | undefined => {
  if (!isRecord(payload)) return undefined;
  if (provider === 'openai') {
    const choices = payload.choices;
    if (!Array.isArray(choices) || !isRecord(choices[0]) || !isRecord(choices[0].message)) return undefined;
    return typeof choices[0].message.content === 'string' ? choices[0].message.content : undefined;
  }
  if (provider === 'claude') {
    const content = payload.content;
    if (!Array.isArray(content)) return undefined;
    const text = content
      .filter((item): item is Record<string, unknown> => isRecord(item) && item.type === 'text')
      .map((item) => item.text)
      .filter((item): item is string => typeof item === 'string');
    return text.join('\n');
  }
  const candidates = payload.candidates;
  if (!Array.isArray(candidates) || !isRecord(candidates[0]) || !isRecord(candidates[0].content)) return undefined;
  const parts = candidates[0].content.parts;
  if (!Array.isArray(parts)) return undefined;
  return parts
    .filter((item): item is Record<string, unknown> => isRecord(item))
    .map((item) => item.text)
    .filter((item): item is string => typeof item === 'string')
    .join('\n');
};

export const extractOffers = async (
  provider: AiProvider,
  apiKey: string,
  pageContent: string,
  fetcher: typeof fetch = fetch,
): Promise<CardOffer[]> => {
  if (!apiKey.trim()) return fail('missing-key', `Add your ${providerNames[provider]} API key first.`);
  const content = pageContent.trim();
  if (!content) return fail('invalid-input', 'Paste relevant promotion text before extracting offers.');
  if (content.length > 40000) return fail('invalid-input', 'Promotion text is too long. Limit it to 40,000 characters.');

  let response: Response;
  try {
    const request = requestDetails(provider, apiKey.trim(), content);
    response = await fetcher(request.url, {
      method: 'POST',
      headers: request.headers,
      body: JSON.stringify(request.body),
    });
  } catch {
    return fail('provider', `${providerNames[provider]} could not be reached. Check your connection and try again.`);
  }

  if (response.status === 429) {
    return fail('rate-limit', `${providerNames[provider]} rate limit reached. Try again later.`);
  }
  if (!response.ok) {
    return fail('provider', `${providerNames[provider]} request failed (${response.status}). Check the key and try again.`);
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    return fail('provider', `${providerNames[provider]} returned an unreadable response.`);
  }
  const text = getResponseText(provider, payload);
  if (!text) return fail('invalid-output', `${providerNames[provider]} returned no offer data.`);
  return normalizeOffers(text);
};
