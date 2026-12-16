import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CategoryTabs } from '../../components/CategoryTabs';
import { EmptyWalletPrompt } from '../../components/EmptyWalletPrompt';
import { OfferCompareCard } from '../../components/OfferCompareCard';
import { OfferFiltersBar } from '../../components/OfferFiltersBar';
import { categories } from '../../data/seedData';
import { rankOffersByProfitability } from '../../domain/profitability';
import { localOfferRepository } from '../../services/offerRepository';
import { usePromotionRefreshStore } from '../../store/usePromotionRefreshStore';
import { useWalletStore } from '../../store/useWalletStore';
import { colors, spacing, typography } from '../../theme/tokens';
import type { OfferCategory } from '../../types/models';

export default function OffersScreen() {
  const router = useRouter();
  const selectedBankIds = useWalletStore((state) => state.selectedBankIds);
  const pinnedOfferIds = useWalletStore((state) => state.pinnedOfferIds);
  const estimatedBillLkr = useWalletStore((state) => state.estimatedBillLkr);
  const togglePinnedOffer = useWalletStore((state) => state.togglePinnedOffer);
  const skipOnboarding = useWalletStore((state) => state.skipOnboarding);
  const refreshFailures = usePromotionRefreshStore((state) => state.failures);
  const refreshVersion = usePromotionRefreshStore((state) => state.refreshVersion);
  const [category, setCategory] = useState<OfferCategory>('DINING');
  const [validTodayOnly, setValidTodayOnly] = useState(true);
  const [allBanks, setAllBanks] = useState(selectedBankIds.length === 0);
  const [showPinned, setShowPinned] = useState(false);

  useEffect(() => {
    setAllBanks(selectedBankIds.length === 0);
  }, [selectedBankIds.length]);

  const tabs = useMemo(() => localOfferRepository.getCategories().map((item) => ({
    ...item,
    count: localOfferRepository.getOffers({ category: item.id }).length,
  })), [refreshVersion]);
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
    refreshVersion,
    selectedBankIds,
    showPinned,
    validTodayOnly,
  ]);
  const categoryName = categories.find((item) => item.id === category)?.label ?? 'Offers';

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>SRI LANKA · CARD OFFERS</Text>
            <Text style={styles.heading}>Save more today</Text>
          </View>
          <Pressable
            accessibilityLabel={showPinned ? 'Show all offers' : 'Show saved offers'}
            onPress={() => setShowPinned((value) => !value)}
            style={styles.iconButton}
          >
            <Ionicons name={showPinned ? 'pricetag-outline' : 'bookmark-outline'} size={20} color={colors.ink} />
            {pinnedOfferIds.length > 0 ? <View style={styles.dot} /> : null}
          </Pressable>
        </View>
        <Text style={styles.subtitle}>
          {selectedBankIds.length
            ? `${selectedBankIds.length} ${selectedBankIds.length === 1 ? 'bank' : 'banks'} selected · Compare your savings`
            : 'Compare card deals across Sri Lanka’s leading banks'}
        </Text>

        {refreshFailures.length > 0 ? (
          <View style={styles.refreshNotice} accessibilityLiveRegion="polite">
            <Text style={styles.refreshNoticeTitle}>Some bank offers could not be refreshed</Text>
            {refreshFailures.map((failure) => (
              <Text key={failure.bankId} style={styles.refreshNoticeText}>
                {failure.bankName}: {failure.message}
              </Text>
            ))}
          </View>
        ) : null}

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
  refreshNotice: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    marginHorizontal: spacing.lg,
    marginTop: spacing.md,
    padding: spacing.md,
  },
  refreshNoticeTitle: {
    color: colors.danger,
    fontSize: 13,
    fontWeight: '800',
    marginBottom: spacing.xs,
  },
  refreshNoticeText: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 18,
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
