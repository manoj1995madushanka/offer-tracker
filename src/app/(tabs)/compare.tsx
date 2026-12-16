import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BankCardBadge } from '../../components/BankCardBadge';
import { banks, categories, creditCards } from '../../data/seedData';
import { evaluateOfferForBill } from '../../domain/profitability';
import { localOfferRepository } from '../../services/offerRepository';
import { colors, formatLkr, spacing, typography } from '../../theme/tokens';
import type { CardOffer, CreditCard, OfferCategory } from '../../types/models';
import { useWalletStore } from '../../store/useWalletStore';

const weekdayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function CompareScreen() {
  const walletCardIds = useWalletStore((state) => state.selectedCardIds);
  const estimatedBillLkr = useWalletStore((state) => state.estimatedBillLkr);
  const setEstimatedBill = useWalletStore((state) => state.setEstimatedBill);
  const [selectedCardIds, setSelectedCardIds] = useState<string[]>(
    walletCardIds.length ? walletCardIds.slice(0, 4) : creditCards.slice(0, 2).map((card) => card.id),
  );
  const [category, setCategory] = useState<OfferCategory>('GROCERIES');
  const [search, setSearch] = useState('');

  const matchingOffers = useMemo(() => localOfferRepository.getOffers({
    category,
    search: search.trim() || undefined,
  }), [category, search]);
  const selectedCards = selectedCardIds
    .map((id) => creditCards.find((card) => card.id === id))
    .filter((card): card is CreditCard => Boolean(card));

  const toggleCard = (cardId: string) => {
    setSelectedCardIds((current) => {
      if (current.includes(cardId)) return current.filter((id) => id !== cardId);
      if (current.length >= 4) return current;
      return [...current, cardId];
    });
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.eyebrow}>SIDE BY SIDE</Text>
        <Text style={styles.heading}>Compare your cards</Text>
        <Text style={styles.subtitle}>Choose 2–4 cards and see which one wins for your bill.</Text>

        <Text style={styles.sectionLabel}>CHOOSE CARDS ({selectedCardIds.length}/4)</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cardPicker}>
          {creditCards.map((card) => {
            const selected = selectedCardIds.includes(card.id);
            const bank = banks.find((item) => item.id === card.bankId);
            if (!bank) return null;
            return (
              <Pressable
                key={card.id}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: selected }}
                onPress={() => toggleCard(card.id)}
                style={[styles.cardOption, selected && styles.selectedCardOption]}
              >
                <View style={styles.cardOptionTop}>
                  <View style={[styles.checkbox, selected && styles.checkedBox]}>
                    {selected ? <Ionicons name="checkmark" size={13} color="#FFFFFF" /> : null}
                  </View>
                  <Text style={styles.optionBank}>{bank.shortName}</Text>
                </View>
                <Text style={styles.optionCard}>{card.name}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <Text style={styles.sectionLabel}>FIND THE OFFER</Text>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={17} color={colors.muted} />
          <TextInput
            accessibilityLabel="Search a merchant"
            onChangeText={setSearch}
            placeholder="Search merchant, e.g. Keells"
            placeholderTextColor={colors.muted}
            style={styles.searchInput}
            value={search}
          />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryPicker}>
          {categories.map((item) => (
            <Pressable
              key={item.id}
              onPress={() => setCategory(item.id)}
              style={[styles.categoryChip, category === item.id && styles.selectedCategoryChip]}
            >
              <Text style={[styles.categoryText, category === item.id && styles.selectedCategoryText]}>
                {item.label}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        <View style={styles.billPanel}>
          <Text style={styles.billLabel}>BILL AMOUNT</Text>
          <View style={styles.billInputWrap}>
            <Text style={styles.rupee}>Rs.</Text>
            <TextInput
              accessibilityLabel="Comparison bill amount"
              keyboardType="number-pad"
              onChangeText={(text) => setEstimatedBill(Number(text.replace(/\D/g, '')) || 0)}
              style={styles.billInput}
              value={estimatedBillLkr ? `${estimatedBillLkr}` : ''}
            />
          </View>
        </View>

        <Text style={styles.sectionLabel}>COMPARISON MATRIX</Text>
        {selectedCards.length < 2 ? (
          <Text style={styles.notice}>Select at least two cards to compare offers.</Text>
        ) : matchingOffers.length === 0 ? (
          <Text style={styles.notice}>No offers found for this category or merchant.</Text>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.matrix}>
            {selectedCards.map((card) => {
              const bank = banks.find((item) => item.id === card.bankId);
              if (!bank) return null;
              const cardOffers = matchingOffers.filter((offer) =>
                offer.bankId === card.bankId
                && (offer.eligibleCardIds.length === 0 || offer.eligibleCardIds.includes(card.id)),
              );
              const best = findBestOffer(cardOffers, estimatedBillLkr);
              return (
                <View key={card.id} style={styles.matrixCard}>
                  <BankCardBadge bank={bank} card={card} />
                  {best ? <OfferMetrics offer={best.offer} result={best.result} /> : (
                    <Text style={styles.noOffer}>No matching offer for this card.</Text>
                  )}
                </View>
              );
            })}
          </ScrollView>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function findBestOffer(cardOffers: CardOffer[], billAmount: number) {
  return cardOffers
    .map((offer) => ({ offer, result: evaluateOfferForBill(offer, billAmount, new Date()) }))
    .sort((a, b) =>
      Number(b.result.isEligibleNow) - Number(a.result.isEligibleNow)
      || b.result.netSavingsLkr - a.result.netSavingsLkr
      || b.result.effectiveDiscountPct - a.result.effectiveDiscountPct,
    )[0];
}

function OfferMetrics({
  offer,
  result,
}: {
  offer: CardOffer;
  result: ReturnType<typeof evaluateOfferForBill>;
}) {
  const discount = offer.discountType === 'PERCENTAGE'
    ? `${offer.discountPercentage ?? 0}%`
    : offer.discountType === 'FLAT_LKR'
      ? formatLkr(offer.flatDiscountLkr ?? 0)
      : offer.discountType === 'BOGO' ? 'BOGO' : '0% EPP';
  const validDays = [
    offer.validDaysOfWeek?.map((day) => weekdayNames[day]).join(', '),
    offer.validDaysOfMonth?.map((day) => `${day}`).join(', '),
  ].filter(Boolean).join(' · ') || 'Every day';

  return (
    <View>
      <Text style={styles.offerName}>{offer.merchantName}</Text>
      <Text style={styles.offerHeadline}>{offer.title}</Text>
      <Metric label="Discount" value={discount} />
      <Metric label="Maximum cap" value={offer.maxDiscountCapLkr ? formatLkr(offer.maxDiscountCapLkr) : 'No cap'} />
      <Metric label="Minimum bill" value={offer.minBillValueLkr ? formatLkr(offer.minBillValueLkr) : 'None'} />
      <Metric label="Valid days" value={validDays} />
      <Metric label="0% EPP months" value={offer.installmentMonths?.join(', ') ?? '—'} />
      <View style={styles.savingsBox}>
        <Text style={styles.savingsLabel}>CALCULATED SAVINGS</Text>
        <Text style={styles.savingsValue}>
          {offer.discountType === 'INSTALLMENT_0_PERCENT' ? '0% APR' : formatLkr(result.netSavingsLkr)}
        </Text>
        <Text style={styles.status}>{result.statusLabel}</Text>
      </View>
    </View>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={styles.metricValue} numberOfLines={2}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: colors.background,
    flex: 1,
  },
  content: {
    paddingBottom: spacing.xxxl,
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
  subtitle: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 20,
    marginTop: 5,
  },
  sectionLabel: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.9,
    marginBottom: spacing.sm,
    marginTop: spacing.xl,
  },
  cardPicker: {
    gap: spacing.sm,
  },
  cardOption: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 14,
    borderWidth: 1,
    minWidth: 145,
    padding: spacing.md,
  },
  selectedCardOption: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  cardOptionTop: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 7,
  },
  checkbox: {
    alignItems: 'center',
    borderColor: '#B9C8C1',
    borderRadius: 5,
    borderWidth: 1.3,
    height: 18,
    justifyContent: 'center',
    width: 18,
  },
  checkedBox: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  optionBank: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '700',
  },
  optionCard: {
    color: colors.ink,
    fontSize: 12,
    fontWeight: '700',
    marginTop: spacing.sm,
  },
  searchBox: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 13,
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  searchInput: {
    color: colors.ink,
    flex: 1,
    fontSize: 13,
    paddingVertical: 12,
  },
  categoryPicker: {
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
  categoryChip: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
  },
  selectedCategoryChip: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  categoryText: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '600',
  },
  selectedCategoryText: {
    color: '#FFFFFF',
  },
  billPanel: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
  },
  billLabel: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: '800',
  },
  billInputWrap: {
    alignItems: 'center',
    flexDirection: 'row',
  },
  rupee: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: '700',
  },
  billInput: {
    color: colors.ink,
    fontSize: 16,
    fontWeight: '800',
    padding: spacing.md,
    textAlign: 'right',
    width: 125,
  },
  matrix: {
    alignItems: 'flex-start',
    gap: spacing.md,
    paddingBottom: spacing.sm,
  },
  matrixCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 16,
    borderWidth: 1,
    padding: spacing.md,
    width: 260,
  },
  offerName: {
    color: colors.ink,
    fontSize: 16,
    fontWeight: '800',
    marginTop: spacing.lg,
  },
  offerHeadline: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '700',
    marginBottom: spacing.sm,
    marginTop: 3,
  },
  metric: {
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 35,
    paddingVertical: 8,
  },
  metricLabel: {
    color: colors.muted,
    fontSize: 11,
    flex: 1,
  },
  metricValue: {
    color: colors.ink,
    flex: 1,
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'right',
  },
  savingsBox: {
    backgroundColor: colors.primarySoft,
    borderRadius: 12,
    marginTop: spacing.sm,
    padding: spacing.md,
  },
  savingsLabel: {
    color: colors.primaryDark,
    fontSize: 9,
    fontWeight: '800',
  },
  savingsValue: {
    color: colors.primaryDark,
    fontSize: 20,
    fontWeight: '800',
    marginTop: 3,
  },
  status: {
    color: colors.primaryDark,
    fontSize: 10,
    marginTop: 2,
  },
  noOffer: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 19,
    marginTop: spacing.lg,
  },
  notice: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    color: colors.muted,
    fontSize: 13,
    padding: spacing.lg,
  },
});
