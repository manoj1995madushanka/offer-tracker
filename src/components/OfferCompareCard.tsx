import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { banks, creditCards } from '../data/seedData';
import { colors, formatLkr, spacing } from '../theme/tokens';
import type { RankedOffer } from '../types/models';
import { BankCardBadge } from './BankCardBadge';

interface OfferCompareCardProps {
  offer: RankedOffer;
  onPress: () => void;
  pinned: boolean;
  onTogglePinned: () => void;
}

export function OfferCompareCard({ offer, onPress, pinned, onTogglePinned }: OfferCompareCardProps) {
  const bank = banks.find((item) => item.id === offer.bankId);
  const card = creditCards.find((item) => offer.matchedCardIds.includes(item.id))
    ?? creditCards.find((item) => item.id === offer.eligibleCardIds[0]);
  if (!bank) return null;

  return (
    <Pressable onPress={onPress} style={[styles.card, offer.isBestProfitablePick && styles.bestCard]}>
      <View style={styles.top}>
        <View style={styles.merchantWrap}>
          {offer.isBestProfitablePick ? (
            <View style={styles.bestBadge}>
              <MaterialCommunityIcons name="trophy" size={12} color="#FFFFFF" />
              <Text style={styles.bestText}>BEST PICK</Text>
            </View>
          ) : null}
          <Text style={styles.merchant}>{offer.merchantName}</Text>
          <Text style={styles.offerTitle}>{offer.title}</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={pinned ? 'Remove saved offer' : 'Save offer'}
          hitSlop={8}
          onPress={(event) => {
            event.stopPropagation();
            onTogglePinned();
          }}
          style={styles.bookmark}
        >
          <MaterialCommunityIcons
            name={pinned ? 'bookmark' : 'bookmark-outline'}
            size={21}
            color={pinned ? colors.primary : colors.muted}
          />
        </Pressable>
      </View>
      <BankCardBadge bank={bank} card={card} compact />
      <View style={styles.divider} />
      <View style={styles.bottom}>
        <View>
          <Text style={styles.meta}>
            {offer.maxDiscountCapLkr ? `Max ${formatLkr(offer.maxDiscountCapLkr)}` : offer.installmentMonths ? `${offer.installmentMonths.join('/')} month EPP` : 'No cap listed'}
            {offer.minBillValueLkr ? `  ·  Min ${formatLkr(offer.minBillValueLkr)}` : ''}
          </Text>
          <Text style={[styles.status, !offer.isEligibleNow && styles.ineligible]}>{offer.statusLabel}</Text>
        </View>
        <View style={styles.savings}>
          <Text style={styles.savingsLabel}>
            {offer.discountType === 'INSTALLMENT_0_PERCENT' ? 'PAY OVER TIME' : 'YOU SAVE'}
          </Text>
          <Text style={styles.savingsAmount}>
            {offer.discountType === 'INSTALLMENT_0_PERCENT'
              ? '0% APR'
              : formatLkr(offer.netSavingsLkr)}
          </Text>
        </View>
      </View>
      {!offer.isOwnedCard ? <Text style={styles.otherBank}>Other Bank Card</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 18,
    borderWidth: 1,
    marginBottom: spacing.md,
    marginHorizontal: spacing.lg,
    padding: spacing.lg,
  },
  bestCard: {
    borderColor: '#B9E4D1',
  },
  top: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  merchantWrap: {
    flex: 1,
  },
  bestBadge: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: colors.primary,
    borderRadius: 20,
    flexDirection: 'row',
    gap: 4,
    marginBottom: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  bestText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  merchant: {
    color: colors.ink,
    fontSize: 17,
    fontWeight: '800',
  },
  offerTitle: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '700',
    marginTop: 3,
  },
  bookmark: {
    padding: spacing.xs,
  },
  divider: {
    backgroundColor: colors.border,
    height: 1,
    marginVertical: spacing.md,
  },
  bottom: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  meta: {
    color: colors.muted,
    fontSize: 11,
  },
  status: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 5,
  },
  ineligible: {
    color: colors.muted,
  },
  savings: {
    alignItems: 'flex-end',
    backgroundColor: colors.primarySoft,
    borderRadius: 12,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
  },
  savingsLabel: {
    color: colors.primaryDark,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  savingsAmount: {
    color: colors.primaryDark,
    fontSize: 16,
    fontWeight: '800',
    marginTop: 2,
  },
  otherBank: {
    color: colors.muted,
    fontSize: 10,
    marginTop: spacing.sm,
  },
});
