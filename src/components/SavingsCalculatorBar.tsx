import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, formatLkr, spacing } from '../theme/tokens';

const quickAmounts = [2500, 5000, 15000, 50000];

interface SavingsCalculatorBarProps {
  amount: number;
  onAmountChange: (amount: number) => void;
  validTodayOnly: boolean;
  onValidTodayChange: (value: boolean) => void;
  allBanks: boolean;
  onAllBanksChange: (value: boolean) => void;
}

export function SavingsCalculatorBar({
  amount,
  onAmountChange,
  validTodayOnly,
  onValidTodayChange,
  allBanks,
  onAllBanksChange,
}: SavingsCalculatorBarProps) {
  return (
    <View style={styles.card}>
      <View style={styles.titleRow}>
        <View>
          <Text style={styles.eyebrow}>SAVINGS CALCULATOR</Text>
          <Text style={styles.title}>What’s your bill?</Text>
        </View>
        <View style={styles.amountInput}>
          <Text style={styles.rupee}>Rs.</Text>
          <TextInput
            accessibilityLabel="Estimated bill amount in Sri Lankan rupees"
            keyboardType="number-pad"
            onChangeText={(text) => onAmountChange(Number(text.replace(/\D/g, '')) || 0)}
            value={amount ? `${amount}` : ''}
            placeholder="15,000"
            placeholderTextColor={colors.muted}
            style={styles.input}
          />
        </View>
      </View>
      <View style={styles.quickAmounts}>
        {quickAmounts.map((quickAmount) => (
          <Pressable
            key={quickAmount}
            onPress={() => onAmountChange(quickAmount)}
            style={[styles.chip, amount === quickAmount && styles.selectedChip]}
          >
            <Text style={[styles.chipText, amount === quickAmount && styles.selectedChipText]}>
              {formatLkr(quickAmount)}
            </Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.toggles}>
        <Toggle
          icon="calendar-check-outline"
          label="Valid today"
          value={validTodayOnly}
          onPress={() => onValidTodayChange(!validTodayOnly)}
        />
        <Toggle
          icon="credit-card-multiple-outline"
          label={allBanks ? 'All banks' : 'My cards'}
          value={allBanks}
          onPress={() => onAllBanksChange(!allBanks)}
        />
      </View>
    </View>
  );
}

interface ToggleProps {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  label: string;
  value: boolean;
  onPress: () => void;
}

function Toggle({ icon, label, value, onPress }: ToggleProps) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      onPress={onPress}
      style={[styles.toggle, value && styles.activeToggle]}
    >
      <MaterialCommunityIcons name={icon} size={16} color={value ? colors.primary : colors.muted} />
      <Text style={[styles.toggleText, value && styles.activeToggleText]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 20,
    borderWidth: 1,
    marginHorizontal: spacing.lg,
    marginTop: spacing.sm,
    padding: spacing.lg,
  },
  titleRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  eyebrow: {
    color: colors.primary,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  title: {
    color: colors.ink,
    fontSize: 16,
    fontWeight: '700',
    marginTop: 4,
  },
  amountInput: {
    alignItems: 'center',
    backgroundColor: colors.background,
    borderRadius: 12,
    flexDirection: 'row',
    minWidth: 130,
    paddingHorizontal: spacing.md,
  },
  rupee: {
    color: colors.muted,
    fontSize: 14,
    fontWeight: '700',
  },
  input: {
    color: colors.ink,
    fontSize: 16,
    fontWeight: '800',
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.md,
    textAlign: 'right',
    width: 90,
  },
  quickAmounts: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  chip: {
    backgroundColor: colors.background,
    borderRadius: 20,
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
  },
  selectedChip: {
    backgroundColor: colors.primarySoft,
  },
  chipText: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '600',
  },
  selectedChipText: {
    color: colors.primaryDark,
  },
  toggles: {
    borderTopColor: colors.border,
    borderTopWidth: 1,
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
    paddingTop: spacing.md,
  },
  toggle: {
    alignItems: 'center',
    backgroundColor: colors.background,
    borderRadius: 12,
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: 9,
  },
  activeToggle: {
    backgroundColor: colors.primarySoft,
  },
  toggleText: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '600',
  },
  activeToggleText: {
    color: colors.primaryDark,
  },
});
