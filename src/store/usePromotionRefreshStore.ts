import { create } from 'zustand';

export type BankRefreshStage = 'policy' | 'robots' | 'fetch' | 'provider' | 'validate' | 'save';

export interface BankRefreshFailure {
  bankId: string;
  bankName: string;
  stage: BankRefreshStage;
  message: string;
}

interface PromotionRefreshState {
  failures: BankRefreshFailure[];
  lastRefreshAt: string | null;
  setRefreshResult: (failures: BankRefreshFailure[], refreshedAt: string) => void;
}

export const usePromotionRefreshStore = create<PromotionRefreshState>((set) => ({
  failures: [],
  lastRefreshAt: null,
  setRefreshResult: (failures, lastRefreshAt) => set({ failures, lastRefreshAt }),
}));
