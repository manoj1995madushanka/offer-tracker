import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { creditCards } from '../data/seedData';
import {
  defaultDailyRefreshSettings,
  parseDailyRefreshSettings,
  persistDailyRefreshSettings,
  updateDailyRefreshSettings,
} from '../domain/refreshSettings';

interface WalletState {
  selectedBankIds: string[];
  pinnedOfferIds: string[];
  estimatedBillLkr: number;
  hasSkippedOnboarding: boolean;
  dailyRefreshEnabled: boolean;
  refreshTime: string;
  hasHydrated: boolean;
  toggleBank: (bankId: string) => void;
  togglePinnedOffer: (offerId: string) => void;
  setEstimatedBill: (amount: number) => void;
  setDailyRefreshEnabled: (enabled: boolean) => void;
  setRefreshTime: (time: string) => void;
  skipOnboarding: () => void;
  setHasHydrated: (hydrated: boolean) => void;
}

export const useWalletStore = create<WalletState>()(
  persist(
    (set) => ({
      selectedBankIds: [],
      pinnedOfferIds: [],
      estimatedBillLkr: 15000,
      hasSkippedOnboarding: false,
      ...defaultDailyRefreshSettings,
      hasHydrated: false,
      toggleBank: (bankId) => set((state) => ({
        selectedBankIds: state.selectedBankIds.includes(bankId)
          ? state.selectedBankIds.filter((id) => id !== bankId)
          : [...state.selectedBankIds, bankId],
        hasSkippedOnboarding: false,
      })),
      togglePinnedOffer: (offerId) => set((state) => ({
        pinnedOfferIds: state.pinnedOfferIds.includes(offerId)
          ? state.pinnedOfferIds.filter((id) => id !== offerId)
          : [...state.pinnedOfferIds, offerId],
      })),
      setEstimatedBill: (amount) => set({
        estimatedBillLkr: Number.isFinite(amount) ? Math.max(0, amount) : 0,
      }),
      setDailyRefreshEnabled: (dailyRefreshEnabled) => set((state) =>
        updateDailyRefreshSettings(state, { dailyRefreshEnabled })),
      setRefreshTime: (refreshTime) => set((state) =>
        updateDailyRefreshSettings(state, { refreshTime })),
      skipOnboarding: () => set({ hasSkippedOnboarding: true }),
      setHasHydrated: (hasHydrated) => set({ hasHydrated }),
    }),
    {
      name: 'offer-tracker-wallet',
      version: 3,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        selectedBankIds: state.selectedBankIds,
        pinnedOfferIds: state.pinnedOfferIds,
        estimatedBillLkr: state.estimatedBillLkr,
        hasSkippedOnboarding: state.hasSkippedOnboarding,
        ...persistDailyRefreshSettings(state),
      }),
      migrate: (persistedState, version) => {
        const state = typeof persistedState === 'object' && persistedState !== null
          ? persistedState as Record<string, unknown>
          : {};
        if (version >= 3) return state;

        const legacyCardIds = Array.isArray(state.selectedCardIds)
          ? state.selectedCardIds.filter((id): id is string => typeof id === 'string')
          : [];
        const { selectedCardIds: _legacyCardIds, ...rest } = state;
        const selectedBankIds = Array.isArray(state.selectedBankIds)
          ? [...new Set(state.selectedBankIds.filter((id): id is string => typeof id === 'string'))]
          : [...new Set(creditCards
            .filter((card) => legacyCardIds.includes(card.id))
            .map((card) => card.bankId))];
        return { ...rest, ...defaultDailyRefreshSettings, selectedBankIds };
      },
      merge: (persistedState, currentState) => {
        const state = typeof persistedState === 'object' && persistedState !== null
          ? persistedState as Record<string, unknown>
          : {};
        return {
          ...currentState,
          selectedBankIds: Array.isArray(state.selectedBankIds)
            ? state.selectedBankIds.filter((id): id is string => typeof id === 'string')
            : currentState.selectedBankIds,
          pinnedOfferIds: Array.isArray(state.pinnedOfferIds)
            ? state.pinnedOfferIds.filter((id): id is string => typeof id === 'string')
            : currentState.pinnedOfferIds,
          estimatedBillLkr: typeof state.estimatedBillLkr === 'number' && Number.isFinite(state.estimatedBillLkr)
            ? Math.max(0, state.estimatedBillLkr)
            : currentState.estimatedBillLkr,
          hasSkippedOnboarding: typeof state.hasSkippedOnboarding === 'boolean'
            ? state.hasSkippedOnboarding
            : currentState.hasSkippedOnboarding,
          ...parseDailyRefreshSettings(state, currentState),
        };
      },
      onRehydrateStorage: () => (state) => state?.setHasHydrated(true),
    },
  ),
);
