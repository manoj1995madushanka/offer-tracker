import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { banks } from '../../data/seedData';
import { colors, spacing, typography } from '../../theme/tokens';
import { useWalletStore } from '../../store/useWalletStore';

export default function WalletScreen() {
  const router = useRouter();
  const selectedBankIds = useWalletStore((state) => state.selectedBankIds);
  const toggleBank = useWalletStore((state) => state.toggleBank);
  const skipOnboarding = useWalletStore((state) => state.skipOnboarding);
  const [search, setSearch] = useState('');

  const filteredBanks = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    return banks.filter((bank) => !term || bank.name.toLocaleLowerCase().includes(term));
  }, [search]);

  const openOffers = () => {
    if (selectedBankIds.length === 0) skipOnboarding();
    router.replace('/(tabs)');
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>YOUR WALLET</Text>
            <Text style={styles.heading}>My banks</Text>
          </View>
          <View style={styles.countBadge}>
            <Text style={styles.countNumber}>{selectedBankIds.length}</Text>
            <Text style={styles.countLabel}>SELECTED</Text>
          </View>
        </View>
        <Text style={styles.intro}>
          Select the banks you use. We’ll show matching offers from those banks.
        </Text>

        <View style={styles.searchBox}>
          <Ionicons name="search" size={18} color={colors.muted} />
          <TextInput
            accessibilityLabel="Search banks"
            onChangeText={setSearch}
            placeholder="Search banks"
            placeholderTextColor={colors.muted}
            style={styles.searchInput}
            value={search}
          />
        </View>

        {filteredBanks.map((bank) => {
          const selected = selectedBankIds.includes(bank.id);
          return (
            <Pressable
              key={bank.id}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: selected }}
              onPress={() => toggleBank(bank.id)}
              style={[styles.bankRow, selected && styles.selectedBankRow]}
            >
              <View style={[styles.bankMark, { backgroundColor: bank.brandColor }]}>
                <MaterialCommunityIcons name="bank-outline" size={18} color="#FFFFFF" />
              </View>
              <Text style={styles.bankName}>{bank.name}</Text>
              <View style={[styles.checkbox, selected && styles.checkedBox]}>
                {selected ? <Ionicons name="checkmark" size={15} color="#FFFFFF" /> : null}
              </View>
            </Pressable>
          );
        })}

        <Pressable
          onPress={openOffers}
          style={[styles.continueButton, selectedBankIds.length === 0 && styles.skipButton]}
        >
          <Text style={[styles.continueText, selectedBankIds.length === 0 && styles.skipText]}>
            {selectedBankIds.length ? 'See matching offers' : 'Skip & Browse All'}
          </Text>
          <Ionicons
            name="arrow-forward"
            size={18}
            color={selectedBankIds.length ? '#FFFFFF' : colors.primary}
          />
        </Pressable>
        {selectedBankIds.length === 0 ? (
          <Pressable onPress={() => { skipOnboarding(); openOffers(); }} style={styles.browseHint}>
            <Text style={styles.browseHintText}>Browse all offers without selecting banks</Text>
          </Pressable>
        ) : null}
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
    paddingHorizontal: spacing.lg,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: spacing.md,
  },
  eyebrow: {
    color: colors.primary,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  heading: {
    color: colors.ink,
    fontSize: typography.display,
    fontWeight: '800',
    marginTop: 4,
  },
  countBadge: {
    alignItems: 'center',
    backgroundColor: colors.primarySoft,
    borderRadius: 16,
    minWidth: 62,
    paddingHorizontal: spacing.sm,
    paddingVertical: 7,
  },
  countNumber: {
    color: colors.primaryDark,
    fontSize: 16,
    fontWeight: '800',
  },
  countLabel: {
    color: colors.primaryDark,
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  intro: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 21,
    marginBottom: spacing.lg,
    marginTop: spacing.sm,
  },
  searchBox: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.lg,
    paddingHorizontal: spacing.md,
  },
  searchInput: {
    color: colors.ink,
    flex: 1,
    fontSize: 14,
    paddingVertical: 13,
  },
  bankRow: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.sm,
    padding: spacing.md,
  },
  selectedBankRow: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  bankMark: {
    alignItems: 'center',
    borderRadius: 11,
    height: 38,
    justifyContent: 'center',
    width: 38,
  },
  bankName: {
    color: colors.ink,
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
  },
  checkbox: {
    alignItems: 'center',
    borderColor: '#B9C8C1',
    borderRadius: 6,
    borderWidth: 1.5,
    height: 22,
    justifyContent: 'center',
    width: 22,
  },
  checkedBox: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  continueButton: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: 14,
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'center',
    marginTop: spacing.lg,
    padding: spacing.md,
  },
  skipButton: {
    backgroundColor: colors.primarySoft,
  },
  continueText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  skipText: {
    color: colors.primaryDark,
  },
  browseHint: {
    alignItems: 'center',
    padding: spacing.md,
  },
  browseHintText: {
    color: colors.muted,
    fontSize: 12,
  },
});
