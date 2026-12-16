import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateOfferForBill, rankOffersByProfitability } from './profitability';
import type { CardOffer } from '../types/models';
import { banks, categories, creditCards, offers } from '../data/seedData';
import { localOfferRepository } from '../services/offerRepository';

const baseOffer: CardOffer = {
  id: 'test-offer',
  title: 'Test discount',
  merchantName: 'Test Merchant',
  category: 'GROCERIES',
  bankId: 'commercial',
  eligibleCardIds: ['commercial-visa-signature'],
  discountType: 'PERCENTAGE',
  discountPercentage: 30,
  maxDiscountCapLkr: 1500,
  minBillValueLkr: 5000,
  validUntil: '2027-12-31',
  termsSummary: [],
};

test('percentage savings respect a maximum discount cap', () => {
  const result = evaluateOfferForBill(baseOffer, 15000, new Date(2027, 0, 6));
  assert.equal(result.netSavingsLkr, 1500);
  assert.equal(result.finalPayableLkr, 13500);
  assert.match(result.statusLabel, /Capped/);
});

test('minimum bill threshold reports the amount still needed', () => {
  const result = evaluateOfferForBill(baseOffer, 3500, new Date(2027, 0, 6));
  assert.equal(result.meetsMinBill, false);
  assert.equal(result.isEligibleNow, false);
  assert.equal(result.netSavingsLkr, 0);
  assert.equal(result.statusLabel, 'Spend Rs. 1,500 more to unlock');
});

test('weekday restrictions are enforced and described', () => {
  const result = evaluateOfferForBill(
    { ...baseOffer, validDaysOfWeek: [4] },
    10000,
    new Date(2027, 0, 6),
  );
  assert.equal(result.isDateValid, false);
  assert.equal(result.statusLabel, 'Valid Thursdays only');
});

test('day-of-month restrictions are enforced', () => {
  const result = evaluateOfferForBill(
    { ...baseOffer, validDaysOfMonth: [23, 24, 25] },
    10000,
    new Date(2027, 0, 7),
  );
  assert.equal(result.isDateValid, false);
  assert.equal(result.statusLabel, 'Valid on days 23, 24, 25');
});

test('flat savings cannot exceed the bill and expired offers are ineligible', () => {
  const flat = evaluateOfferForBill(
    { ...baseOffer, discountType: 'FLAT_LKR', flatDiscountLkr: 1000, minBillValueLkr: 0 },
    500,
    new Date(2027, 0, 6),
  );
  assert.equal(flat.netSavingsLkr, 500);
  assert.equal(flat.finalPayableLkr, 0);

  const expired = evaluateOfferForBill(baseOffer, 10000, new Date(2028, 0, 1));
  assert.equal(expired.isEligibleNow, false);
  assert.equal(expired.statusLabel, 'Offer expired');
});

test('ranking selects the highest savings offer for each merchant and category', () => {
  const candidates = offers.filter((item) => item.merchantName === 'Keells');
  const ranked = rankOffersByProfitability(
    candidates,
    ['commercial', 'seylan'],
    15000,
    new Date(2027, 0, 7),
  );
  assert.equal(ranked.length, 2);
  assert.equal(ranked.filter((item) => item.isBestProfitablePick).length, 1);
  assert.equal(ranked[0].id, 'keells-commercial');
});

test('all-bank ranking includes non-owned cards and marks their ownership', () => {
  const ranked = rankOffersByProfitability(
    offers.filter((item) => item.category === 'GROCERIES'),
    ['commercial'],
    15000,
    new Date(2027, 0, 7),
    true,
  );
  assert.ok(ranked.some((item) => !item.isOwnedBank));
  assert.ok(ranked.some((item) => item.isOwnedBank));
});

test('0% installment offers are not presented as cash-savings best picks', () => {
  const installmentOffer = offers.find((item) => item.id === 'abans-commercial-epp');
  assert.ok(installmentOffer);
  const [ranked] = rankOffersByProfitability(
    [installmentOffer],
    ['commercial'],
    50000,
    new Date(2027, 0, 7),
  );
  assert.equal(ranked.isEligibleNow, true);
  assert.equal(ranked.netSavingsLkr, 0);
  assert.equal(ranked.isBestProfitablePick, false);
});

test('seed data covers the required Sri Lankan banks, cards, and offer categories', () => {
  assert.ok(banks.length >= 9);
  assert.ok(creditCards.length >= 23);
  assert.equal(banks.some((bank) => bank.id === 'standard'), false);
  assert.equal(creditCards.some((card) => card.bankId === 'standard'), false);
  assert.ok(offers.length >= 24);
  for (const category of categories) {
    assert.ok(localOfferRepository.getOffers({ category: category.id }).length > 0);
  }
  assert.equal(localOfferRepository.getOfferById('keells-commercial')?.merchantName, 'Keells');
});
