import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

interface WalletState {
  selectedCardIds: string[];
  pinnedOfferIds: string[];
  estimatedBillLkr: number;
  hasSkippedOnboarding: boolean;
  hasHydrated: boolean;
  toggleCard: (cardId: string) => void;
  togglePinnedOffer: (offerId: string) => void;
  setEstimatedBill: (amount: number) => void;
  skipOnboarding: () => void;
  setHasHydrated: (hydrated: boolean) => void;
}

export const useWalletStore = create<WalletState>()(
  persist(
    (set) => ({
      selectedCardIds: [],
      pinnedOfferIds: [],
      estimatedBillLkr: 15000,
      hasSkippedOnboarding: false,
      hasHydrated: false,
      toggleCard: (cardId) => set((state) => ({
        selectedCardIds: state.selectedCardIds.includes(cardId)
          ? state.selectedCardIds.filter((id) => id !== cardId)
          : [...state.selectedCardIds, cardId],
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
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ selectedCardIds, pinnedOfferIds, estimatedBillLkr, hasSkippedOnboarding }) => ({
        selectedCardIds,
        pinnedOfferIds,
        estimatedBillLkr,
        hasSkippedOnboarding,
      }),
      onRehydrateStorage: () => (state) => state?.setHasHydrated(true),
    },
  ),
);
