import { create } from 'zustand';
import type { BankRefreshFailure } from '../services/bankPromotionSync';

interface PromotionRefreshState {
  failures: BankRefreshFailure[];
  refreshVersion: number;
  setFailures: (failures: BankRefreshFailure[]) => void;
}

export const usePromotionRefreshStore = create<PromotionRefreshState>((set) => ({
  failures: [],
  refreshVersion: 0,
  setFailures: (failures) => set((state) => ({
    failures,
    refreshVersion: state.refreshVersion + 1,
  })),
}));
