import assert from 'node:assert/strict';
import test from 'node:test';
import { AiOfferError } from './aiOfferExtractor';
import { localOfferRepository } from './offerRepository';
import { refreshOffersFromText } from './offerRefreshService';

const offerId = 'refresh-test-offer';
const validOutput = {
  offers: [{
    id: offerId,
    title: '20% off groceries',
    merchantName: 'Test Merchant',
    category: 'GROCERIES',
    bankId: 'commercial',
    eligibleCardIds: ['commercial-visa-signature'],
    discountType: 'PERCENTAGE',
    discountPercentage: 20,
    validUntil: '2027-12-31',
    termsSummary: ['Valid at participating stores.'],
  }],
};

const response = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

test('only updates the offer catalog after extraction validates successfully', async () => {
  assert.equal(localOfferRepository.getOfferById(offerId), undefined);
  await assert.rejects(
    refreshOffersFromText('openai', 'test-key', 'promotion text', async () => response({}, 429)),
    (error: unknown) => error instanceof AiOfferError && error.code === 'rate-limit',
  );
  assert.equal(localOfferRepository.getOfferById(offerId), undefined);

  const count = await refreshOffersFromText('openai', 'test-key', 'promotion text', async () =>
    response({ choices: [{ message: { content: JSON.stringify(validOutput) } }] }));
  assert.equal(count, 1);
  assert.equal(localOfferRepository.getOfferById(offerId)?.merchantName, 'Test Merchant');
});
