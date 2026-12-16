import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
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
import { banks, creditCards } from '../../data/seedData';
import { colors, spacing, typography } from '../../theme/tokens';
import { useWalletStore } from '../../store/useWalletStore';

export default function WalletScreen() {
  const router = useRouter();
  const selectedCardIds = useWalletStore((state) => state.selectedCardIds);
  const toggleCard = useWalletStore((state) => state.toggleCard);
  const skipOnboarding = useWalletStore((state) => state.skipOnboarding);
  const [search, setSearch] = useState('');
  const [expandedBanks, setExpandedBanks] = useState<string[]>([banks[0]?.id ?? '']);

  const filteredBanks = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    return banks.filter((bank) => {
      const bankCards = creditCards.filter((card) => card.bankId === bank.id);
      return !term
        || bank.name.toLocaleLowerCase().includes(term)
        || bankCards.some((card) => card.name.toLocaleLowerCase().includes(term));
    });
  }, [search]);

  const openOffers = () => {
    if (selectedCardIds.length === 0) skipOnboarding();
    router.replace('/(tabs)');
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>YOUR WALLET</Text>
            <Text style={styles.heading}>My cards</Text>
          </View>
          <View style={styles.countBadge}>
            <Text style={styles.countNumber}>{selectedCardIds.length}</Text>
            <Text style={styles.countLabel}>ACTIVE</Text>
          </View>
        </View>
        <Text style={styles.intro}>
          Select the cards you carry. We’ll match them to the offers that save you the most.
        </Text>

        <View style={styles.searchBox}>
          <Ionicons name="search" size={18} color={colors.muted} />
          <TextInput
            accessibilityLabel="Search banks and cards"
            onChangeText={setSearch}
            placeholder="Search bank or card tier"
            placeholderTextColor={colors.muted}
            style={styles.searchInput}
            value={search}
          />
        </View>

        {filteredBanks.map((bank) => {
          const bankCards = creditCards.filter((card) => card.bankId === bank.id);
          const selectedCount = bankCards.filter((card) => selectedCardIds.includes(card.id)).length;
          const expanded = expandedBanks.includes(bank.id) || Boolean(search.trim());
          return (
            <View key={bank.id} style={styles.bankSection}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded }}
                onPress={() => setExpandedBanks((current) =>
                  current.includes(bank.id)
                    ? current.filter((id) => id !== bank.id)
                    : [...current, bank.id],
                )}
                style={styles.bankHeader}
              >
                <View style={[styles.bankMark, { backgroundColor: bank.brandColor }]}>
                  <MaterialCommunityIcons name="bank-outline" size={18} color="#FFFFFF" />
                </View>
                <View style={styles.bankNameWrap}>
                  <Text style={styles.bankName}>{bank.name}</Text>
                  <Text style={styles.cardCount}>{bankCards.length} cards available</Text>
                </View>
                {selectedCount > 0 ? (
                  <View style={styles.selectedCount}>
                    <Text style={styles.selectedCountText}>{selectedCount}</Text>
                  </View>
                ) : null}
                <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={19} color={colors.muted} />
              </Pressable>
              {expanded ? (
                <View style={styles.cardList}>
                  {bankCards.map((card) => {
                    const selected = selectedCardIds.includes(card.id);
                    return (
                      <Pressable
                        key={card.id}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: selected }}
                        onPress={() => toggleCard(card.id)}
                        style={styles.cardRow}
                      >
                        <View style={[styles.checkbox, selected && styles.checkedBox]}>
                          {selected ? <Ionicons name="checkmark" size={15} color="#FFFFFF" /> : null}
                        </View>
                        <View style={styles.cardCopy}>
                          <Text style={styles.cardName}>{card.name}</Text>
                          <Text style={styles.cardNetwork}>{card.network} · {card.tier}</Text>
                        </View>
                        <MaterialCommunityIcons name="credit-card-outline" size={20} color={bank.brandColor} />
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}
            </View>
          );
        })}

        <Pressable onPress={openOffers} style={[styles.continueButton, selectedCardIds.length === 0 && styles.skipButton]}>
          <Text style={[styles.continueText, selectedCardIds.length === 0 && styles.skipText]}>
            {selectedCardIds.length ? 'See my matched offers' : 'Skip & Browse All'}
          </Text>
          <Ionicons
            name="arrow-forward"
            size={18}
            color={selectedCardIds.length ? '#FFFFFF' : colors.primary}
          />
        </Pressable>
        {selectedCardIds.length === 0 ? (
          <Pressable onPress={() => { skipOnboarding(); openOffers(); }} style={styles.browseHint}>
            <Text style={styles.browseHintText}>Browse all offers without adding cards</Text>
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
  bankSection: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: spacing.sm,
    overflow: 'hidden',
  },
  bankHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.md,
  },
  bankMark: {
    alignItems: 'center',
    borderRadius: 11,
    height: 38,
    justifyContent: 'center',
    width: 38,
  },
  bankNameWrap: {
    flex: 1,
  },
  bankName: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: '700',
  },
  cardCount: {
    color: colors.muted,
    fontSize: 11,
    marginTop: 3,
  },
  selectedCount: {
    alignItems: 'center',
    backgroundColor: colors.primarySoft,
    borderRadius: 10,
    height: 22,
    justifyContent: 'center',
    width: 22,
  },
  selectedCountText: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: '800',
  },
  cardList: {
    borderTopColor: colors.border,
    borderTopWidth: 1,
    paddingHorizontal: spacing.md,
  },
  cardRow: {
    alignItems: 'center',
    borderBottomColor: colors.border,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: spacing.md,
    paddingVertical: spacing.md,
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
  cardCopy: {
    flex: 1,
  },
  cardName: {
    color: colors.ink,
    fontSize: 13,
    fontWeight: '700',
  },
  cardNetwork: {
    color: colors.muted,
    fontSize: 11,
    marginTop: 3,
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
