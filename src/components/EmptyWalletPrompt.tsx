import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, spacing } from '../theme/tokens';

interface EmptyWalletPromptProps {
  onAddCards: () => void;
  onBrowseAll: () => void;
}

export function EmptyWalletPrompt({ onAddCards, onBrowseAll }: EmptyWalletPromptProps) {
  return (
    <View style={styles.card}>
      <View style={styles.icon}>
        <MaterialCommunityIcons name="wallet-plus-outline" size={28} color={colors.primary} />
      </View>
      <Text style={styles.title}>Add your cards to find your best deal</Text>
      <Text style={styles.description}>
        See offers matched to your cards, or browse promotions from every bank.
      </Text>
      <Pressable onPress={onAddCards} style={styles.primaryButton}>
        <Text style={styles.primaryText}>Choose my cards</Text>
      </Pressable>
      <Pressable onPress={onBrowseAll} style={styles.secondaryButton}>
        <Text style={styles.secondaryText}>Skip & Browse All</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 22,
    borderWidth: 1,
    margin: spacing.lg,
    padding: spacing.xl,
  },
  icon: {
    alignItems: 'center',
    backgroundColor: colors.primarySoft,
    borderRadius: 18,
    height: 56,
    justifyContent: 'center',
    width: 56,
  },
  title: {
    color: colors.ink,
    fontSize: 18,
    fontWeight: '800',
    marginTop: spacing.md,
    textAlign: 'center',
  },
  description: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 20,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  primaryButton: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: 12,
    marginTop: spacing.lg,
    padding: spacing.md,
    width: '100%',
  },
  primaryText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryButton: {
    padding: spacing.md,
  },
  secondaryText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '700',
  },
});
