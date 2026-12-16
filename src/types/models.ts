export interface Bank {
  id: string;
  name: string;
  shortName: string;
  brandColor: string;
}

export type CardNetwork = 'VISA' | 'MASTERCARD' | 'AMEX' | 'UNIONPAY';
export type CardTier =
  | 'CLASSIC'
  | 'GOLD'
  | 'PLATINUM'
  | 'SIGNATURE'
  | 'INFINITE'
  | 'WORLD';

export interface CreditCard {
  id: string;
  bankId: string;
  name: string;
  network: CardNetwork;
  tier: CardTier;
  annualFeeLkr?: number;
}

export type OfferCategory =
  | 'DINING'
  | 'GROCERIES'
  | 'ONLINE_SHOPPING'
  | 'FASHION_RETAIL'
  | 'TRAVEL_HOTELS'
  | 'HEALTH_WELLNESS'
  | 'ELECTRONICS_EPP'
  | 'AUTOMOTIVE_FUEL';

export type DiscountType =
  | 'PERCENTAGE'
  | 'FLAT_LKR'
  | 'INSTALLMENT_0_PERCENT'
  | 'BOGO';

export interface CardOffer {
  id: string;
  title: string;
  merchantName: string;
  category: OfferCategory;
  bankId: string;
  eligibleCardIds: string[];
  discountType: DiscountType;
  discountPercentage?: number;
  flatDiscountLkr?: number;
  maxDiscountCapLkr?: number | null;
  minBillValueLkr?: number | null;
  installmentMonths?: number[];
  validDaysOfWeek?: number[];
  validDaysOfMonth?: number[];
  validUntil: string;
  promoCode?: string;
  termsSummary: string[];
}

export interface OfferEvaluation {
  isDateValid: boolean;
  meetsMinBill: boolean;
  isEligibleNow: boolean;
  netSavingsLkr: number;
  finalPayableLkr: number;
  effectiveDiscountPct: number;
  statusLabel: string;
}

export interface RankedOffer extends CardOffer, OfferEvaluation {
  isBestProfitablePick: boolean;
  isOwnedCard: boolean;
  matchedCardIds: string[];
}
