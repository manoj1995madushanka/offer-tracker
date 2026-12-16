import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, spacing } from '../theme/tokens';

interface OfferFiltersBarProps {
  validTodayOnly: boolean;
  onValidTodayChange: (value: boolean) => void;
  allBanks: boolean;
  onAllBanksChange: (value: boolean) => void;
}

export function OfferFiltersBar({
  validTodayOnly,
  onValidTodayChange,
  allBanks,
  onAllBanksChange,
}: OfferFiltersBarProps) {
  return (
    <View style={styles.card}>
      <View style={styles.toggles}>
        <Toggle
          icon="calendar-check-outline"
          label="Valid today"
          value={validTodayOnly}
          onPress={() => onValidTodayChange(!validTodayOnly)}
        />
        <Toggle
          icon="credit-card-multiple-outline"
          label={allBanks ? 'All banks' : 'My banks'}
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
  toggles: {
    flexDirection: 'row',
    gap: spacing.sm,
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
