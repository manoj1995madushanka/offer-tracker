import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  Alert,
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
import { useWalletStore } from '../../store/useWalletStore';
import { useOfferCatalogStore } from '../../store/useOfferCatalogStore';

export default function OfferDetailsScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const catalogOffers = useOfferCatalogStore((state) => state.offers);
  const offer = useMemo(() => typeof id === 'string'
    ? localOfferRepository.getOfferById(id)
    : undefined, [catalogOffers, id]);
  const estimatedBillLkr = useWalletStore((state) => state.estimatedBillLkr);
  const setEstimatedBill = useWalletStore((state) => state.setEstimatedBill);
  const selectedBankIds = useWalletStore((state) => state.selectedBankIds);
  const pinnedOfferIds = useWalletStore((state) => state.pinnedOfferIds);
  const togglePinnedOffer = useWalletStore((state) => state.togglePinnedOffer);
  const [copied, setCopied] = useState(false);

  if (!offer) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <Pressable onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={20} color={colors.ink} />
        </Pressable>
        <Text style={styles.notFound}>We couldn’t find this offer.</Text>
      </SafeAreaView>
    );
  }

  const bank = banks.find((item) => item.id === offer.bankId);
  const eligibleCards = creditCards.filter((card) =>
    card.bankId === offer.bankId
    && (offer.eligibleCardIds.length === 0 || offer.eligibleCardIds.includes(card.id)),
  );
  const evaluation = evaluateOfferForBill(offer, estimatedBillLkr, new Date());
  const categoryName = categories.find((item) => item.id === offer.category)?.label ?? offer.category;
  const isPinned = pinnedOfferIds.includes(offer.id);

  const copyPromoCode = async () => {
    if (!offer.promoCode) return;
    await Clipboard.setStringAsync(offer.promoCode);
    setCopied(true);
    Alert.alert('Promo code copied', `${offer.promoCode} is ready to paste.`);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.nav}>
          <Pressable accessibilityLabel="Go back" onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={20} color={colors.ink} />
          </Pressable>
          <Text style={styles.navTitle}>Offer details</Text>
          <Pressable
            accessibilityLabel={isPinned ? 'Remove saved offer' : 'Save offer'}
            onPress={() => togglePinnedOffer(offer.id)}
            style={styles.backButton}
          >
            <MaterialCommunityIcons
              name={isPinned ? 'bookmark' : 'bookmark-outline'}
              size={20}
              color={isPinned ? colors.primary : colors.ink}
            />
          </Pressable>
        </View>

        <View style={styles.hero}>
          <Text style={styles.category}>{categoryName.toUpperCase()}</Text>
          <Text style={styles.merchant}>{offer.merchantName}</Text>
          <Text style={styles.offerTitle}>{offer.title}</Text>
          {bank ? <BankCardBadge bank={bank} compact /> : null}
          <View style={styles.savingsPanel}>
            <View>
              <Text style={styles.savingsLabel}>
                {offer.discountType === 'INSTALLMENT_0_PERCENT' ? 'PAYMENT PLAN' : 'ESTIMATED SAVINGS'}
              </Text>
              <Text style={styles.savingsAmount}>
                {offer.discountType === 'INSTALLMENT_0_PERCENT'
                  ? '0% interest'
                  : formatLkr(evaluation.netSavingsLkr)}
              </Text>
            </View>
            <View style={styles.payable}>
              <Text style={styles.payableLabel}>FINAL PAYABLE</Text>
              <Text style={styles.payableAmount}>{formatLkr(evaluation.finalPayableLkr)}</Text>
            </View>
          </View>
          <Text style={styles.status}>{evaluation.statusLabel}</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Try your bill amount</Text>
          <Text style={styles.helper}>Adjust the amount to see your estimated savings.</Text>
          <View style={styles.amountRow}>
            <Text style={styles.rupee}>Rs.</Text>
            <TextInput
              accessibilityLabel="Offer bill amount"
              keyboardType="number-pad"
              onChangeText={(text) => setEstimatedBill(Number(text.replace(/\D/g, '')) || 0)}
              style={styles.amountInput}
              value={estimatedBillLkr ? `${estimatedBillLkr}` : ''}
            />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Offer details</Text>
          <DetailRow
            label="Discount"
            value={offer.discountType === 'PERCENTAGE'
              ? `${offer.discountPercentage ?? 0}%`
              : offer.discountType === 'FLAT_LKR'
                ? formatLkr(offer.flatDiscountLkr ?? 0)
                : offer.discountType === 'BOGO' ? 'Buy one, get one' : '0% interest installments'}
          />
          {offer.maxDiscountCapLkr != null ? (
            <DetailRow label="Maximum discount" value={formatLkr(offer.maxDiscountCapLkr)} />
          ) : null}
          <DetailRow
            label="Minimum spend"
            value={offer.minBillValueLkr ? formatLkr(offer.minBillValueLkr) : 'No minimum listed'}
          />
          {offer.installmentMonths?.length ? (
            <DetailRow label="Installment terms" value={`${offer.installmentMonths.join(', ')} months`} />
          ) : null}
        </View>

        {offer.promoCode ? (
          <View style={styles.promoPanel}>
            <View>
              <Text style={styles.promoLabel}>PROMO CODE</Text>
              <Text style={styles.promoCode}>{offer.promoCode}</Text>
            </View>
            <Pressable onPress={copyPromoCode} style={styles.copyButton}>
              <Ionicons name={copied ? 'checkmark' : 'copy-outline'} size={16} color="#FFFFFF" />
              <Text style={styles.copyText}>{copied ? 'Copied' : 'Copy'}</Text>
            </Pressable>
          </View>
        ) : null}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Card eligibility</Text>
          <Text style={styles.helper}>
            {selectedBankIds.includes(offer.bankId)
              ? 'You selected this bank. Check that your specific card is eligible for the offer.'
              : 'These cards from this bank are eligible for the offer.'}
          </Text>
          {eligibleCards.map((card) => {
            const cardBank = banks.find((item) => item.id === card.bankId);
            if (!cardBank) return null;
            return (
              <View key={card.id} style={styles.eligibleRow}>
                <BankCardBadge bank={cardBank} card={card} />
              </View>
            );
          })}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>When it’s valid</Text>
          <View style={styles.validRow}>
            <MaterialCommunityIcons name="calendar-month-outline" size={19} color={colors.primary} />
            <Text style={styles.validText}>
              {offer.validDaysOfWeek?.length
                ? `Days of week: ${offer.validDaysOfWeek.map((day) => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][day]).join(', ')}`
                : 'Every day'}
              {offer.validDaysOfMonth?.length
                ? ` · Dates ${offer.validDaysOfMonth.join(', ')}`
                : ''}
            </Text>
          </View>
          <View style={styles.validRow}>
            <MaterialCommunityIcons name="calendar-clock-outline" size={19} color={colors.primary} />
            <Text style={styles.validText}>Offer ends {new Date(`${offer.validUntil.slice(0, 10)}T00:00:00`).toLocaleDateString()}</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Terms & conditions</Text>
          {offer.termsSummary.map((term, index) => (
            <View key={`${offer.id}-term-${index}`} style={styles.termRow}>
              <View style={styles.bullet} />
              <Text style={styles.termText}>{term}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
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
  },
  nav: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
  },
  backButton: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 13,
    borderWidth: 1,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  navTitle: {
    color: colors.ink,
    fontSize: 15,
    fontWeight: '700',
  },
  hero: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 20,
    borderWidth: 1,
    marginTop: spacing.sm,
    padding: spacing.lg,
  },
  category: {
    color: colors.primary,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  merchant: {
    color: colors.ink,
    fontSize: typography.title,
    fontWeight: '800',
    marginTop: spacing.sm,
  },
  offerTitle: {
    color: colors.primary,
    fontSize: 15,
    fontWeight: '700',
    marginBottom: spacing.md,
    marginTop: 4,
  },
  savingsPanel: {
    backgroundColor: colors.primarySoft,
    borderRadius: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.lg,
    padding: spacing.md,
  },
  savingsLabel: {
    color: colors.primaryDark,
    fontSize: 9,
    fontWeight: '800',
  },
  savingsAmount: {
    color: colors.primaryDark,
    fontSize: 20,
    fontWeight: '800',
    marginTop: 4,
  },
  payable: {
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  payableLabel: {
    color: colors.muted,
    fontSize: 9,
    fontWeight: '800',
  },
  payableAmount: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: '800',
    marginTop: 4,
  },
  status: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '700',
    marginTop: spacing.sm,
  },
  section: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 18,
    borderWidth: 1,
    marginTop: spacing.md,
    padding: spacing.lg,
  },
  sectionTitle: {
    color: colors.ink,
    fontSize: 16,
    fontWeight: '800',
  },
  helper: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 4,
  },
  detailRow: {
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    paddingTop: spacing.md,
  },
  detailLabel: {
    color: colors.muted,
    fontSize: 12,
  },
  detailValue: {
    color: colors.ink,
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'right',
  },
  amountRow: {
    alignItems: 'center',
    backgroundColor: colors.background,
    borderRadius: 12,
    flexDirection: 'row',
    marginTop: spacing.md,
    paddingHorizontal: spacing.md,
  },
  rupee: {
    color: colors.muted,
    fontSize: 14,
    fontWeight: '700',
  },
  amountInput: {
    color: colors.ink,
    flex: 1,
    fontSize: 17,
    fontWeight: '800',
    padding: spacing.md,
    textAlign: 'right',
  },
  promoPanel: {
    alignItems: 'center',
    backgroundColor: '#173A32',
    borderRadius: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    padding: spacing.lg,
  },
  promoLabel: {
    color: '#C4DBD2',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  promoCode: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
    marginTop: 3,
  },
  copyButton: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: 10,
    flexDirection: 'row',
    gap: 5,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  copyText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  eligibleRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.md,
  },
  ownedTag: {
    color: colors.primary,
    fontSize: 9,
    fontWeight: '800',
  },
  validRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  validText: {
    color: colors.ink,
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
  },
  termRow: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  bullet: {
    backgroundColor: colors.primary,
    borderRadius: 3,
    height: 6,
    marginTop: 6,
    width: 6,
  },
  termText: {
    color: colors.muted,
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
  },
  notFound: {
    color: colors.ink,
    fontSize: 16,
    padding: spacing.lg,
  },
});
