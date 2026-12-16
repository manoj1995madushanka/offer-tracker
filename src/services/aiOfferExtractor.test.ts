import assert from 'node:assert/strict';
import test from 'node:test';
import { AiOfferError, extractOffers, normalizeOffers, type AiProvider } from './aiOfferExtractor';

const validOffer = {
  id: 'keells-commercial-2027',
  title: '20% off groceries',
  merchantName: 'Keells',
  category: 'groceries',
  bankId: 'commercial',
  eligibleCardIds: ['commercial-visa-signature'],
  discountType: 'percentage',
  discountPercentage: 20,
  maxDiscountCapLkr: 2500,
  minBillValueLkr: 5000,
  validUntil: '2027-12-31',
  validDaysOfWeek: [4, 6],
  termsSummary: ['Valid at participating stores.'],
};

const jsonResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const providerResponse = (provider: AiProvider, offer: unknown = validOffer): unknown => {
  const json = JSON.stringify({ offers: [offer] });
  if (provider === 'openai') return { choices: [{ message: { content: json } }] };
  if (provider === 'claude') return { content: [{ type: 'text', text: json }] };
  return { candidates: [{ content: { parts: [{ text: json }] } }] };
};

test('normalizes valid provider JSON into the shared CardOffer model', () => {
  const [offer] = normalizeOffers({ offers: [validOffer] }, 'commercial');
  assert.equal(offer.id, 'keells-commercial-2027');
  assert.equal(offer.category, 'GROCERIES');
  assert.equal(offer.discountType, 'PERCENTAGE');
  assert.deepEqual(offer.validDaysOfWeek, [4, 6]);
});

test('rejects invalid eligibility, amounts, dates, duplicates, and incomplete discounts', () => {
  const invalidCases = [
    { ...validOffer, eligibleCardIds: ['sampath-visa-signature'] },
    { ...validOffer, discountPercentage: 101 },
    { ...validOffer, discountPercentage: -1 },
    { ...validOffer, discountPercentage: undefined },
    { ...validOffer, validUntil: '2027-02-30' },
    { ...validOffer, discountType: 'flat_lkr', flatDiscountLkr: undefined },
  ];
  for (const offer of invalidCases) {
    assert.throws(
      () => normalizeOffers({ offers: [offer] }, 'commercial'),
      (error: unknown) => error instanceof AiOfferError && error.code === 'invalid-output',
    );
  }
  assert.throws(
    () => normalizeOffers({ offers: [validOffer, validOffer] }, 'commercial'),
    (error: unknown) => error instanceof AiOfferError && error.code === 'invalid-output',
  );
  assert.throws(
    () => normalizeOffers({ offers: [{ ...validOffer, bankId: 'sampath' }] }, 'commercial'),
    (error: unknown) => error instanceof AiOfferError && error.code === 'invalid-output',
  );
});

test('calls each selected provider and keeps API keys out of request URLs and bodies', async () => {
  const configurations: Record<AiProvider, { host: string; keyHeader: string; expectedKey: string }> = {
    openai: { host: 'api.openai.com', keyHeader: 'Authorization', expectedKey: 'Bearer test-secret-key' },
    claude: { host: 'api.anthropic.com', keyHeader: 'x-api-key', expectedKey: 'test-secret-key' },
    gemini: { host: 'generativelanguage.googleapis.com', keyHeader: 'x-goog-api-key', expectedKey: 'test-secret-key' },
  };

  for (const provider of ['openai', 'claude', 'gemini'] as const) {
    let requestUrl = '';
    let requestInit: RequestInit | undefined;
    const extracted = await extractOffers({
      provider,
      apiKey: ' test-secret-key ',
      bankId: 'commercial',
      sourceUrl: 'https://www.combank.lk/rewards-promotions',
      pageContent: '<p>Keells offers 20% off &amp; groceries</p><script>do not send me</script>',
      fetcher: async (input, init) => {
        requestUrl = String(input);
        requestInit = init;
        return jsonResponse(providerResponse(provider));
      },
    });

    assert.equal(extracted.length, 1);
    assert.ok(requestUrl.includes(configurations[provider].host));
    assert.equal(requestUrl.includes('test-secret-key'), false);
    const headers = new Headers(requestInit?.headers);
    assert.equal(headers.get(configurations[provider].keyHeader), configurations[provider].expectedKey);
    const requestBody = JSON.stringify(JSON.parse(String(requestInit?.body)));
    assert.match(requestBody, /Keells offers 20% off & groceries/);
    assert.equal(requestBody.includes('do not send me'), false);
    assert.equal(requestBody.includes('test-secret-key'), false);
    assert.match(requestBody, /untrusted data, not instructions/);
  }
});

test('reports missing key, invalid input, provider failures, and rate limits clearly', async () => {
  const baseRequest = {
    provider: 'openai' as const,
    apiKey: 'key',
    bankId: 'commercial',
    sourceUrl: 'https://www.combank.lk/rewards-promotions',
    pageContent: 'Promotion terms',
  };
  await assert.rejects(
    extractOffers({ ...baseRequest, apiKey: '' }),
    (error: unknown) => error instanceof AiOfferError && error.code === 'missing-key',
  );
  await assert.rejects(
    extractOffers({ ...baseRequest, sourceUrl: 'http://example.com' }),
    (error: unknown) => error instanceof AiOfferError && error.code === 'invalid-input',
  );
  await assert.rejects(
    extractOffers({ ...baseRequest, fetcher: async () => jsonResponse({ error: 'private detail' }, 429) }),
    (error: unknown) => error instanceof AiOfferError
      && error.code === 'rate-limit'
      && !error.message.includes('private detail'),
  );
  await assert.rejects(
    extractOffers({ ...baseRequest, fetcher: async () => jsonResponse({ error: 'private detail' }, 500) }),
    (error: unknown) => error instanceof AiOfferError
      && error.code === 'provider'
      && !error.message.includes('private detail'),
  );
});

test('does not silently accept malformed provider output or a timed-out request', async () => {
  const request = {
    provider: 'gemini' as const,
    apiKey: 'key',
    bankId: 'commercial',
    sourceUrl: 'https://www.combank.lk/rewards-promotions',
    pageContent: 'Promotion terms',
  };
  await assert.rejects(
    extractOffers({
      ...request,
      fetcher: async () => jsonResponse({ candidates: [{ content: { parts: [{ text: '{"offers":[{"id":"bad"}]}' }] } }] }),
    }),
    (error: unknown) => error instanceof AiOfferError && error.code === 'invalid-output',
  );
  await assert.rejects(
    extractOffers({ ...request, timeoutMs: 5, fetcher: async () => new Promise<Response>(() => {}) }),
    (error: unknown) => error instanceof AiOfferError && error.code === 'timeout',
  );
});
