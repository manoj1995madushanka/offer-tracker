import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { creditCards } from '../data/seedData';

interface WalletState {
  selectedBankIds: string[];
  pinnedOfferIds: string[];
  estimatedBillLkr: number;
  hasSkippedOnboarding: boolean;
  hasHydrated: boolean;
  toggleBank: (bankId: string) => void;
  togglePinnedOffer: (offerId: string) => void;
  setEstimatedBill: (amount: number) => void;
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
      skipOnboarding: () => set({ hasSkippedOnboarding: true }),
      setHasHydrated: (hasHydrated) => set({ hasHydrated }),
    }),
    {
      name: 'offer-tracker-wallet',
      version: 2,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ selectedBankIds, pinnedOfferIds, estimatedBillLkr, hasSkippedOnboarding }) => ({
        selectedBankIds,
        pinnedOfferIds,
        estimatedBillLkr,
        hasSkippedOnboarding,
      }),
      migrate: (persistedState, version) => {
        const state = typeof persistedState === 'object' && persistedState !== null
          ? persistedState as Record<string, unknown>
          : {};
        if (version >= 2) return state;

        const legacyCardIds = Array.isArray(state.selectedCardIds)
          ? state.selectedCardIds.filter((id): id is string => typeof id === 'string')
          : [];
        const { selectedCardIds: _legacyCardIds, ...rest } = state;
        const selectedBankIds = [...new Set(creditCards
          .filter((card) => legacyCardIds.includes(card.id))
          .map((card) => card.bankId))];
        return { ...rest, selectedBankIds };
      },
      onRehydrateStorage: () => (state) => state?.setHasHydrated(true),
    },
  ),
);
