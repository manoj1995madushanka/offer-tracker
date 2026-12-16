import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { colors, spacing } from '../theme/tokens';
import type { Bank, CreditCard } from '../types/models';

interface BankCardBadgeProps {
  bank: Bank;
  card?: CreditCard;
  compact?: boolean;
}

export function BankCardBadge({ bank, card, compact = false }: BankCardBadgeProps) {
  return (
    <View style={[styles.badge, compact && styles.compact]}>
      <View style={[styles.mark, { backgroundColor: bank.brandColor }]}>
        <MaterialCommunityIcons name="credit-card-outline" size={14} color="#FFFFFF" />
      </View>
      <View style={styles.copy}>
        <Text style={styles.bank} numberOfLines={1}>{bank.shortName}</Text>
        {card ? <Text style={styles.card} numberOfLines={1}>{card.name}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.sm,
    maxWidth: 220,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
  },
  compact: {
    borderWidth: 0,
    paddingHorizontal: 0,
    paddingVertical: 2,
  },
  mark: {
    alignItems: 'center',
    borderRadius: 7,
    height: 28,
    justifyContent: 'center',
    width: 28,
  },
  copy: {
    flexShrink: 1,
  },
  bank: {
    color: colors.ink,
    fontSize: 12,
    fontWeight: '700',
  },
  card: {
    color: colors.muted,
    fontSize: 11,
    marginTop: 1,
  },
});
