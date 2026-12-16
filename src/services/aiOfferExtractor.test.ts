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

const response = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

test('normalizes valid provider JSON into the CardOffer model', () => {
  const [offer] = normalizeOffers(JSON.stringify({ offers: [validOffer] }));
  assert.equal(offer.id, 'keells-commercial-2027');
  assert.equal(offer.category, 'GROCERIES');
  assert.equal(offer.discountType, 'PERCENTAGE');
  assert.deepEqual(offer.validDaysOfWeek, [4, 6]);
});

test('rejects unsupported cards, impossible dates, and duplicate offer ids', () => {
  assert.throws(() => normalizeOffers(JSON.stringify({ offers: [
    { ...validOffer, eligibleCardIds: ['unknown-card'] },
  ] })), (error: unknown) => error instanceof AiOfferError && error.code === 'invalid-output');
  assert.throws(() => normalizeOffers(JSON.stringify({ offers: [
    { ...validOffer, validUntil: '2027-02-30' },
  ] })), (error: unknown) => error instanceof AiOfferError && error.code === 'invalid-output');
  assert.throws(() => normalizeOffers(JSON.stringify({ offers: [validOffer, validOffer] })),
    (error: unknown) => error instanceof AiOfferError && error.code === 'invalid-output');
});

test('reports missing keys and rate limits without leaking provider responses', async () => {
  await assert.rejects(
    extractOffers('openai', '', 'promotion text', async () => response({})),
    (error: unknown) => error instanceof AiOfferError && error.code === 'missing-key',
  );
  await assert.rejects(
    extractOffers('claude', 'test-key', 'promotion text', async () => response({ error: 'private detail' }, 429)),
    (error: unknown) => error instanceof AiOfferError
      && error.code === 'rate-limit'
      && !error.message.includes('private detail'),
  );
});

test('uses the selected provider and sends the supplied page text for extraction', async () => {
  const providerBodies: Record<AiProvider, unknown> = {
    openai: { choices: [{ message: { content: JSON.stringify({ offers: [validOffer] }) } }] },
    claude: { content: [{ type: 'text', text: JSON.stringify({ offers: [validOffer] }) }] },
    gemini: { candidates: [{ content: { parts: [{ text: JSON.stringify({ offers: [validOffer] }) }] } }] },
  };
  const endpoints: Record<AiProvider, string> = {
    openai: 'api.openai.com',
    claude: 'api.anthropic.com',
    gemini: 'generativelanguage.googleapis.com',
  };

  for (const provider of ['openai', 'claude', 'gemini'] as const) {
    let requestUrl = '';
    let requestInit: RequestInit | undefined;
    const extracted = await extractOffers(provider, 'user-api-key', 'Keells offers 20% off', async (input, init) => {
      requestUrl = String(input);
      requestInit = init;
      return response(providerBodies[provider]);
    });

    assert.equal(extracted.length, 1);
    assert.ok(requestUrl.includes(endpoints[provider]));
    assert.equal(requestUrl.includes('user-api-key'), false);
    const headers = new Headers(requestInit?.headers);
    const authHeader = provider === 'openai'
      ? 'Authorization'
      : provider === 'claude'
        ? 'x-api-key'
        : 'x-goog-api-key';
    assert.equal(headers.get(authHeader), provider === 'openai' ? 'Bearer ' + 'user-api-key' : 'user-api-key');
    const requestBody = JSON.parse(String(requestInit?.body)) as Record<string, unknown>;
    assert.match(JSON.stringify(requestBody), /Keells offers 20% off/);
    assert.equal(JSON.stringify(requestBody).includes('user-api-key'), false);
  }
});

test('rejects unsupported model output instead of returning offers', async () => {
  await assert.rejects(
    extractOffers('gemini', 'user-api-key', 'promotion text', async () =>
      response({ candidates: [{ content: { parts: [{ text: '{"offers":[{"id":"bad"}]}' }] } }] })),
    (error: unknown) => error instanceof AiOfferError && error.code === 'invalid-output',
  );
});
