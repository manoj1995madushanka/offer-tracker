import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CategoryTabs } from '../../components/CategoryTabs';
import { EmptyWalletPrompt } from '../../components/EmptyWalletPrompt';
import { OfferCompareCard } from '../../components/OfferCompareCard';
import { OfferFiltersBar } from '../../components/OfferFiltersBar';
import { banks, categories, offers } from '../../data/seedData';
import { rankOffersByProfitability } from '../../domain/profitability';
import { refreshOffers, type OfferRefreshResult } from '../../services/offerRefresh';
import { localOfferRepository } from '../../services/offerRepository';
import { colors, spacing, typography } from '../../theme/tokens';
import { useWalletStore } from '../../store/useWalletStore';
import type { OfferCategory } from '../../types/models';

export default function OffersScreen() {
  const router = useRouter();
  const selectedBankIds = useWalletStore((state) => state.selectedBankIds);
  const pinnedOfferIds = useWalletStore((state) => state.pinnedOfferIds);
  const estimatedBillLkr = useWalletStore((state) => state.estimatedBillLkr);
  const togglePinnedOffer = useWalletStore((state) => state.togglePinnedOffer);
  const skipOnboarding = useWalletStore((state) => state.skipOnboarding);
  const lastSuccessfulRefreshAt = useWalletStore((state) => state.lastSuccessfulRefreshAt);
  const recordSuccessfulRefresh = useWalletStore((state) => state.recordSuccessfulRefresh);
  const [category, setCategory] = useState<OfferCategory>('DINING');
  const [validTodayOnly, setValidTodayOnly] = useState(true);
  const [allBanks, setAllBanks] = useState(selectedBankIds.length === 0);
  const [showPinned, setShowPinned] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshResult, setRefreshResult] = useState<OfferRefreshResult | null>(null);

  useEffect(() => {
    setAllBanks(selectedBankIds.length === 0);
  }, [selectedBankIds.length]);

  const tabs = useMemo(() => localOfferRepository.getCategories().map((item) => ({
    ...item,
    count: offers.filter((offer) => offer.category === item.id).length,
  })), []);
  const rankedOffers = useMemo(() => rankOffersByProfitability(
    localOfferRepository.getOffers(showPinned ? {} : { category }),
    selectedBankIds,
    estimatedBillLkr,
    new Date(),
    allBanks || showPinned,
  ).filter((offer) =>
    (!showPinned || pinnedOfferIds.includes(offer.id))
    && (!validTodayOnly || showPinned || offer.isDateValid),
  ), [
    allBanks,
    category,
    estimatedBillLkr,
    pinnedOfferIds,
    selectedBankIds,
    showPinned,
    validTodayOnly,
  ]);
  const categoryName = categories.find((item) => item.id === category)?.label ?? 'Offers';
  const lastRefreshLabel = lastSuccessfulRefreshAt
    ? new Date(lastSuccessfulRefreshAt).toLocaleString()
    : 'Not yet refreshed';

  const handleRefresh = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    setRefreshResult(null);
    try {
      const result = await refreshOffers();
      if (result.refreshedBankIds.length > 0) {
        recordSuccessfulRefresh(new Date().toISOString());
      }
      setRefreshResult(result);
    } catch (error) {
      setRefreshResult({
        refreshedBankIds: [],
        bankErrors: [],
        error: error instanceof Error ? error.message : 'Refresh failed. Please try again.',
      });
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>SRI LANKA · CARD OFFERS</Text>
            <Text style={styles.heading}>Save more today</Text>
          </View>
          <View style={styles.headerActions}>
            <Pressable
              accessibilityLabel={showPinned ? 'Show all offers' : 'Show saved offers'}
              onPress={() => setShowPinned((value) => !value)}
              style={styles.iconButton}
            >
              <Ionicons name={showPinned ? 'pricetag-outline' : 'bookmark-outline'} size={20} color={colors.ink} />
              {pinnedOfferIds.length > 0 ? <View style={styles.dot} /> : null}
            </Pressable>
            <Pressable
              accessibilityLabel="Refresh settings"
              onPress={() => router.push('/settings')}
              style={styles.iconButton}
            >
              <Ionicons name="settings-outline" size={20} color={colors.ink} />
            </Pressable>
          </View>
        </View>
        <Text style={styles.subtitle}>
          {selectedBankIds.length
            ? `${selectedBankIds.length} ${selectedBankIds.length === 1 ? 'bank' : 'banks'} selected · Compare your savings`
            : 'Compare card deals across Sri Lanka’s leading banks'}
        </Text>

        <View style={styles.refreshPanel}>
          <View style={styles.refreshHeader}>
            <View style={styles.refreshInfo}>
              <Text style={styles.refreshTitle}>Offer updates</Text>
              <Text style={styles.refreshSubtitle} accessibilityLiveRegion="polite">
                Last successful refresh: {lastRefreshLabel}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ busy: isRefreshing, disabled: isRefreshing }}
              disabled={isRefreshing}
              onPress={handleRefresh}
              style={[styles.refreshButton, isRefreshing && styles.refreshButtonDisabled]}
            >
              {isRefreshing ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Ionicons name="refresh" size={16} color="#FFFFFF" />
              )}
              <Text style={styles.refreshButtonText}>{isRefreshing ? 'Refreshing' : 'Refresh'}</Text>
            </Pressable>
          </View>
          {refreshResult ? (
            <View accessibilityLiveRegion="polite" style={styles.refreshFeedback}>
              <Text style={refreshResult.error ? styles.refreshError : styles.refreshSuccess}>
                {refreshResult.error
                  ? `Refresh not completed: ${refreshResult.error}`
                  : refreshResult.bankErrors.length
                    ? `Updated ${refreshResult.refreshedBankIds.length} banks; ${refreshResult.bankErrors.length} failed.`
                    : `Updated offers from ${refreshResult.refreshedBankIds.length} banks.`}
              </Text>
              {refreshResult.bankErrors.map(({ bankId, message }) => (
                <Text key={bankId} style={styles.bankRefreshError}>
                  {banks.find((bank) => bank.id === bankId)?.name ?? bankId}: {message}
                </Text>
              ))}
            </View>
          ) : null}
        </View>

        <OfferFiltersBar
          validTodayOnly={validTodayOnly}
          onValidTodayChange={setValidTodayOnly}
          allBanks={allBanks}
          onAllBanksChange={setAllBanks}
        />
        <CategoryTabs categories={tabs} selected={category} onSelect={setCategory} />
        <View style={styles.sectionHeading}>
          <View>
            <Text style={styles.sectionTitle}>{showPinned ? 'Saved offers' : `${categoryName} offers`}</Text>
            <Text style={styles.sectionSubtitle}>
              Ranked by savings on {estimatedBillLkr.toLocaleString('en-LK')} LKR
            </Text>
          </View>
          <Text style={styles.offerCount}>{rankedOffers.length} DEALS</Text>
        </View>

        {selectedBankIds.length === 0 && !allBanks ? (
          <EmptyWalletPrompt
            onAddCards={() => router.push('/(tabs)/wallet')}
            onBrowseAll={() => { skipOnboarding(); setAllBanks(true); }}
          />
        ) : rankedOffers.length ? (
          rankedOffers.map((offer) => (
            <OfferCompareCard
              key={offer.id}
              offer={offer}
              onPress={() => router.push(`/offer/${offer.id}`)}
              pinned={pinnedOfferIds.includes(offer.id)}
              onTogglePinned={() => togglePinnedOffer(offer.id)}
            />
          ))
        ) : (
          <View style={styles.empty}>
            <Ionicons name="calendar-outline" size={25} color={colors.muted} />
            <Text style={styles.emptyTitle}>No deals match this view</Text>
            <Text style={styles.emptyText}>
              Try another category, or turn off “Valid today” to see upcoming and expired offers.
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: colors.background,
    flex: 1,
  },
  content: {
    paddingBottom: spacing.xxxl,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  headerActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  eyebrow: {
    color: colors.primary,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.1,
  },
  heading: {
    color: colors.ink,
    fontSize: typography.title,
    fontWeight: '800',
    marginTop: 5,
  },
  iconButton: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 14,
    borderWidth: 1,
    height: 42,
    justifyContent: 'center',
    width: 42,
  },
  dot: {
    backgroundColor: colors.primary,
    borderRadius: 4,
    height: 7,
    position: 'absolute',
    right: 8,
    top: 8,
    width: 7,
  },
  subtitle: {
    color: colors.muted,
    fontSize: 13,
    paddingHorizontal: spacing.lg,
    paddingTop: 5,
  },
  refreshPanel: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 16,
    borderWidth: 1,
    marginHorizontal: spacing.lg,
    marginTop: spacing.lg,
    padding: spacing.md,
  },
  refreshHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  refreshInfo: {
    flex: 1,
    paddingRight: spacing.sm,
  },
  refreshTitle: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: '800',
  },
  refreshSubtitle: {
    color: colors.muted,
    fontSize: 11,
    marginTop: 3,
  },
  refreshButton: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: 11,
    flexDirection: 'row',
    gap: spacing.xs,
    justifyContent: 'center',
    minWidth: 90,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
  },
  refreshButtonDisabled: {
    opacity: 0.7,
  },
  refreshButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  refreshFeedback: {
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: spacing.md,
    paddingTop: spacing.sm,
  },
  refreshError: {
    color: colors.danger,
    fontSize: 12,
    lineHeight: 18,
  },
  refreshSuccess: {
    color: colors.primaryDark,
    fontSize: 12,
    lineHeight: 18,
  },
  bankRefreshError: {
    color: colors.danger,
    fontSize: 11,
    lineHeight: 17,
    marginTop: spacing.xs,
  },
  sectionHeading: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    paddingTop: spacing.md,
  },
  sectionTitle: {
    color: colors.ink,
    fontSize: 18,
    fontWeight: '800',
  },
  sectionSubtitle: {
    color: colors.muted,
    fontSize: 11,
    marginTop: 3,
  },
  offerCount: {
    color: colors.primary,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  empty: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 18,
    borderWidth: 1,
    margin: spacing.lg,
    padding: spacing.xl,
  },
  emptyTitle: {
    color: colors.ink,
    fontSize: 16,
    fontWeight: '800',
    marginTop: spacing.sm,
  },
  emptyText: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 18,
    marginTop: spacing.xs,
    textAlign: 'center',
  },
});
