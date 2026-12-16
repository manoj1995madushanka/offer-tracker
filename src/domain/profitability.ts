import { creditCards } from '../data/seedData';
import type { CardOffer, OfferEvaluation, RankedOffer } from '../types/models';
import { formatLkr } from '../theme/tokens';

const weekdayNames = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'];

const dateKey = (date: Date): string => {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const dateRestrictionLabel = (offer: CardOffer, targetDate: Date): string | undefined => {
  if (!Number.isFinite(targetDate.getTime())) return 'Invalid date';
  if (dateKey(targetDate) > offer.validUntil.slice(0, 10)) return 'Offer expired';

  if (offer.validDaysOfWeek && !offer.validDaysOfWeek.includes(targetDate.getDay())) {
    const days = [...new Set(offer.validDaysOfWeek)].sort((a, b) => a - b);
    if (days.length === 1) return `Valid ${weekdayNames[days[0]]} only`;
    return `Valid ${days.map((day) => weekdayNames[day]).join(', ')}`;
  }

  if (offer.validDaysOfMonth && !offer.validDaysOfMonth.includes(targetDate.getDate())) {
    const days = [...offer.validDaysOfMonth].sort((a, b) => a - b);
    return `Valid on days ${days.join(', ')}`;
  }

  return undefined;
};

export const evaluateOfferForBill = (
  offer: CardOffer,
  billAmountLkr: number,
  targetDate: Date,
): OfferEvaluation => {
  const bill = Number.isFinite(billAmountLkr) ? Math.max(0, billAmountLkr) : 0;
  const minBill = Math.max(0, offer.minBillValueLkr ?? 0);
  const restriction = dateRestrictionLabel(offer, targetDate);
  const isDateValid = restriction === undefined;
  const meetsMinBill = bill >= minBill;
  let netSavingsLkr = 0;
  let capped = false;

  if (offer.discountType === 'PERCENTAGE' || offer.discountType === 'BOGO') {
    const rawSavings = bill * (Math.max(0, offer.discountPercentage ?? 0) / 100);
    const cap = Math.max(0, offer.maxDiscountCapLkr ?? Number.POSITIVE_INFINITY);
    netSavingsLkr = Math.min(rawSavings, cap, bill);
    capped = rawSavings > cap;
  } else if (offer.discountType === 'FLAT_LKR') {
    netSavingsLkr = Math.min(Math.max(0, offer.flatDiscountLkr ?? 0), bill);
  }

  if (!isDateValid || !meetsMinBill) netSavingsLkr = 0;
  const effectiveDiscountPct = bill > 0 ? (netSavingsLkr / bill) * 100 : 0;
  let statusLabel = 'No discount amount listed';

  if (restriction) {
    statusLabel = restriction;
  } else if (!meetsMinBill) {
    statusLabel = `Spend ${formatLkr(minBill - bill)} more to unlock`;
  } else if (offer.discountType === 'INSTALLMENT_0_PERCENT') {
    statusLabel = `0% installments${offer.installmentMonths?.length ? `: ${offer.installmentMonths.join(', ')} months` : ''}`;
  } else if (offer.discountType === 'BOGO' && !offer.discountPercentage) {
    statusLabel = 'Buy one, get one';
  } else if (netSavingsLkr > 0) {
    statusLabel = `Save ${formatLkr(netSavingsLkr)}${capped ? ' (Capped)' : ''}`;
  } else if (offer.discountType === 'BOGO') {
    statusLabel = 'Buy one, get one';
  }

  return {
    isDateValid,
    meetsMinBill,
    isEligibleNow: isDateValid && meetsMinBill,
    netSavingsLkr,
    finalPayableLkr: Math.max(0, bill - netSavingsLkr),
    effectiveDiscountPct,
    statusLabel,
  };
};

export const rankOffersByProfitability = (
  offers: CardOffer[],
  userCardIds: string[],
  billAmountLkr: number,
  targetDate: Date,
  includeOtherCards = false,
): RankedOffer[] => {
  const cardById = new Map(creditCards.map((card) => [card.id, card]));
  const ranked = offers.flatMap((offer) => {
    const matchedCardIds = userCardIds.filter((cardId) => {
      const card = cardById.get(cardId);
      if (!card || card.bankId !== offer.bankId) return false;
      return offer.eligibleCardIds.length === 0 || offer.eligibleCardIds.includes(cardId);
    });
    const isOwnedCard = matchedCardIds.length > 0;
    if (!isOwnedCard && !includeOtherCards) return [];
    return [{
      ...offer,
      ...evaluateOfferForBill(offer, billAmountLkr, targetDate),
      isBestProfitablePick: false,
      isOwnedCard,
      matchedCardIds,
    }];
  });

  ranked.sort((a, b) =>
    Number(b.isEligibleNow) - Number(a.isEligibleNow)
    || b.netSavingsLkr - a.netSavingsLkr
    || b.effectiveDiscountPct - a.effectiveDiscountPct
    || a.id.localeCompare(b.id),
  );

  const bestByMerchantCategory = new Set<string>();
  return ranked.map((item) => {
    if (!item.isEligibleNow || item.netSavingsLkr <= 0) return item;
    const key = `${item.merchantName.toLocaleLowerCase()}::${item.category}`;
    if (bestByMerchantCategory.has(key)) return item;
    bestByMerchantCategory.add(key);
    return { ...item, isBestProfitablePick: true };
  });
};
