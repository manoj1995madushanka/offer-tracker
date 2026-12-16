export interface BankRefreshError {
  bankId: string;
  message: string;
}

export interface OfferRefreshResult {
  refreshedBankIds: string[];
  bankErrors: BankRefreshError[];
  error?: string;
}

export const AI_PROVIDER_MISSING_MESSAGE =
  'Live refresh is unavailable because an AI provider is not configured. Configure a provider on the server to refresh offers; your current offers are unchanged.';

export async function refreshOffers(): Promise<OfferRefreshResult> {
  return {
    refreshedBankIds: [],
    bankErrors: [],
    error: AI_PROVIDER_MISSING_MESSAGE,
  };
}
