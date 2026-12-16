import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { banks } from '../../data/seedData';
import { isValidLocalTime } from '../../domain/refreshSettings';
import { colors, spacing, typography } from '../../theme/tokens';
import { useWalletStore } from '../../store/useWalletStore';

export default function WalletScreen() {
  const router = useRouter();
  const selectedBankIds = useWalletStore((state) => state.selectedBankIds);
  const toggleBank = useWalletStore((state) => state.toggleBank);
  const skipOnboarding = useWalletStore((state) => state.skipOnboarding);
  const dailyRefreshEnabled = useWalletStore((state) => state.dailyRefreshEnabled);
  const refreshTime = useWalletStore((state) => state.refreshTime);
  const setDailyRefreshEnabled = useWalletStore((state) => state.setDailyRefreshEnabled);
  const setRefreshTime = useWalletStore((state) => state.setRefreshTime);
  const [search, setSearch] = useState('');
  const [refreshTimeInput, setRefreshTimeInput] = useState(refreshTime);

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

        <View style={styles.refreshPanel}>
          <View style={styles.refreshHeader}>
            <View style={styles.refreshCopy}>
              <Text style={styles.refreshTitle}>Daily background refresh</Text>
              <Text style={styles.refreshDescription}>Best-effort on iOS and Android</Text>
            </View>
            <Switch
              accessibilityLabel="Enable daily background refresh"
              onValueChange={setDailyRefreshEnabled}
              value={dailyRefreshEnabled}
              trackColor={{ false: colors.border, true: colors.primary }}
            />
          </View>
          <View style={styles.timeRow}>
            <Text style={styles.timeLabel}>Local time</Text>
            <TextInput
              accessibilityLabel="Daily refresh time in 24-hour local time"
              keyboardType="numbers-and-punctuation"
              maxLength={5}
              onBlur={() => setRefreshTimeInput(refreshTime)}
              onChangeText={(value) => {
                setRefreshTimeInput(value);
                if (isValidLocalTime(value)) setRefreshTime(value);
              }}
              placeholder="00:00"
              placeholderTextColor={colors.muted}
              style={styles.timeInput}
              value={refreshTimeInput}
            />
          </View>
          <Text style={styles.refreshNote}>
            Your device may delay or skip scheduled work. Web background scheduling is unsupported;
            reload the page to re-read the bundled sample catalog. Live bank offers are not fetched.
          </Text>
        </View>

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
  refreshPanel: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: spacing.lg,
    padding: spacing.md,
  },
  refreshHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  refreshCopy: {
    flex: 1,
  },
  refreshTitle: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: '800',
  },
  refreshDescription: {
    color: colors.muted,
    fontSize: 11,
    marginTop: 3,
  },
  timeRow: {
    alignItems: 'center',
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
  },
  timeLabel: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '700',
  },
  timeInput: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: '700',
    paddingVertical: spacing.sm,
    textAlign: 'right',
    width: 76,
  },
  refreshNote: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: 16,
    marginTop: spacing.xs,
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
