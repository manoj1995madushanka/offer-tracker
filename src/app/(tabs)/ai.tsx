import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { banks } from '../../data/seedData';
import { AiOfferError, type AiProvider } from '../../services/aiOfferExtractor';
import { getProviderKey, removeProviderKey, saveProviderKey } from '../../services/aiProviderKeyStore';
import { refreshOffersFromText } from '../../services/offerRefreshService';
import { colors, spacing, typography } from '../../theme/tokens';

const providers: { id: AiProvider; label: string }[] = [
  { id: 'openai', label: 'OpenAI' },
  { id: 'claude', label: 'Claude' },
  { id: 'gemini', label: 'Gemini' },
];

const sourceUrls: Record<string, string> = {
  commercial: 'https://www.combank.lk/rewards-promotions',
  sampath: 'https://www.sampath.lk/sampath-cards/credit-card-offer',
  hnb: 'https://www.hnb.lk/card-promotion',
  ntb: 'https://www.nationstrust.com/promotions',
  boc: 'https://www.boc.lk/personal-banking/card-offers',
  seylan: 'https://www.seylan.lk/promotions',
  dfcc: 'https://www.dfcc.lk/credit-card-offers',
  hsbc: 'https://www.hsbc.bank.in/credit-cards/offers/',
  ndb: 'https://www.ndbbank.com/cards/card-offers',
};

type StatusMessage = { kind: 'success' | 'error'; text: string };

export default function AiSetupScreen() {
  const [provider, setProvider] = useState<AiProvider>('openai');
  const [bankId, setBankId] = useState(banks[0].id);
  const [apiKey, setApiKey] = useState('');
  const [sourceUrl, setSourceUrl] = useState(sourceUrls[banks[0].id]);
  const [pageContent, setPageContent] = useState('');
  const [busy, setBusy] = useState(false);
  const [keyBusy, setKeyBusy] = useState(false);
  const [status, setStatus] = useState<StatusMessage | null>(null);

  useEffect(() => {
    let active = true;
    setApiKey('');
    void getProviderKey(provider)
      .then((key) => {
        if (active) setApiKey(key ?? '');
      })
      .catch(() => {
        if (active) setStatus({ kind: 'error', text: 'Could not load the saved provider key.' });
      });
    return () => {
      active = false;
    };
  }, [provider]);

  const selectBank = (nextBankId: string) => {
    setBankId(nextBankId);
    setSourceUrl(sourceUrls[nextBankId]);
    setStatus(null);
  };

  const saveKey = async () => {
    setKeyBusy(true);
    setStatus(null);
    try {
      await saveProviderKey(provider, apiKey);
      setStatus({
        kind: 'success',
        text: Platform.OS === 'web'
          ? 'Key is held in memory for this browser session only.'
          : 'Key saved in this device’s secure storage.',
      });
    } catch (error) {
      setStatus({
        kind: 'error',
        text: error instanceof Error ? error.message : 'Could not save the key securely.',
      });
    } finally {
      setKeyBusy(false);
    }
  };

  const clearKey = async () => {
    setKeyBusy(true);
    setStatus(null);
    try {
      await removeProviderKey(provider);
      setApiKey('');
      setStatus({ kind: 'success', text: 'Saved key removed.' });
    } catch {
      setStatus({ kind: 'error', text: 'Could not remove the saved key.' });
    } finally {
      setKeyBusy(false);
    }
  };

  const extract = async () => {
    if (busy) return;
    setBusy(true);
    setStatus(null);
    try {
      const extracted = await refreshOffersFromText({
        provider,
        apiKey,
        bankId,
        sourceUrl,
        pageContent,
      });
      setStatus({
        kind: 'success',
        text: `Saved ${extracted.length} validated ${extracted.length === 1 ? 'offer' : 'offers'} for ${banks.find((bank) => bank.id === bankId)?.name}.`,
      });
      setPageContent('');
    } catch (error) {
      setStatus({
        kind: 'error',
        text: error instanceof AiOfferError
          ? error.message
          : error instanceof Error
            ? error.message
            : 'Could not save extracted offers. Existing catalog data was kept.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.eyebrow}>PROVIDER SETUP</Text>
        <Text style={styles.heading}>AI offer extraction</Text>
        <Text style={styles.intro}>
          Select an AI provider and bank, then paste promotion page text to extract offers into your catalog.
          Page text is sent directly to the selected provider.
        </Text>

        <Text style={styles.label}>AI PROVIDER</Text>
        <View style={styles.providerOptions}>
          {providers.map((item) => (
            <Pressable
              key={item.id}
              accessibilityRole="radio"
              accessibilityState={{ selected: provider === item.id }}
              onPress={() => { setProvider(item.id); setStatus(null); }}
              style={[styles.providerOption, provider === item.id && styles.selectedProvider]}
            >
              <Text style={[styles.providerText, provider === item.id && styles.selectedProviderText]}>
                {item.label}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.label}>PROVIDER API KEY</Text>
        <TextInput
          accessibilityLabel={`${providers.find((item) => item.id === provider)?.label} API key`}
          autoCapitalize="none"
          autoCorrect={false}
          onChangeText={setApiKey}
          placeholder="Paste your provider API key"
          placeholderTextColor={colors.muted}
          secureTextEntry
          style={styles.input}
          value={apiKey}
        />
        <View style={styles.keyActions}>
          <Pressable accessibilityRole="button" disabled={keyBusy} onPress={() => { void saveKey(); }} style={styles.secondaryButton}>
            <Text style={styles.secondaryButtonText}>{keyBusy ? 'Saving…' : 'Save key'}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" disabled={keyBusy} onPress={() => { void clearKey(); }} style={styles.removeButton}>
            <Text style={styles.removeButtonText}>Remove key</Text>
          </Pressable>
        </View>
        <Text style={styles.hint}>
          iOS and Android use OS-backed secure storage. Web keeps keys in memory only for this browser session; keys are never written to AsyncStorage.
        </Text>

        <Text style={styles.label}>BANK</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.bankOptions}>
          {banks.map((bank) => (
            <Pressable
              key={bank.id}
              accessibilityRole="radio"
              accessibilityState={{ selected: bankId === bank.id }}
              onPress={() => selectBank(bank.id)}
              style={[styles.bankOption, bankId === bank.id && styles.selectedBank]}
            >
              <Text style={[styles.bankText, bankId === bank.id && styles.selectedBankText]}>{bank.shortName}</Text>
            </Pressable>
          ))}
        </ScrollView>

        <Text style={styles.label}>SOURCE PAGE URL</Text>
        <TextInput
          accessibilityLabel="Source promotion page URL"
          autoCapitalize="none"
          autoCorrect={false}
          onChangeText={setSourceUrl}
          placeholder="https://bank.example/offers"
          placeholderTextColor={colors.muted}
          style={styles.input}
          value={sourceUrl}
        />

        <Text style={styles.label}>PROMOTION PAGE TEXT</Text>
        <TextInput
          accessibilityLabel="Promotion page text"
          maxLength={40000}
          multiline
          onChangeText={setPageContent}
          placeholder="Paste relevant promotion text copied from the bank page"
          placeholderTextColor={colors.muted}
          style={styles.contentInput}
          textAlignVertical="top"
          value={pageContent}
        />
        <Text style={styles.hint}>{pageContent.length.toLocaleString()} / 40,000 characters</Text>

        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={() => { void extract(); }}
          style={[styles.primaryButton, busy && styles.disabledButton]}
        >
          <Ionicons name="sparkles-outline" size={18} color="#FFFFFF" />
          <Text style={styles.primaryButtonText}>{busy ? 'Extracting…' : 'Extract and save offers'}</Text>
        </Pressable>

        {status ? (
          <View accessibilityLiveRegion="polite" style={[styles.statusBox, status.kind === 'error' && styles.errorStatus]}>
            <Text style={[styles.statusText, status.kind === 'error' && styles.errorText]}>{status.text}</Text>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { backgroundColor: colors.background, flex: 1 },
  content: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  eyebrow: { color: colors.primary, fontSize: 10, fontWeight: '800', letterSpacing: 1.1 },
  heading: { color: colors.ink, fontSize: typography.title, fontWeight: '800', marginTop: spacing.sm },
  intro: { color: colors.muted, fontSize: typography.body, lineHeight: 21, marginBottom: spacing.xl, marginTop: spacing.sm },
  label: { color: colors.muted, fontSize: 10, fontWeight: '800', letterSpacing: 0.8, marginBottom: spacing.sm, marginTop: spacing.lg },
  providerOptions: { flexDirection: 'row', gap: spacing.sm },
  providerOption: { alignItems: 'center', backgroundColor: colors.surface, borderColor: colors.border, borderRadius: 12, borderWidth: 1, flex: 1, padding: spacing.md },
  selectedProvider: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  providerText: { color: colors.muted, fontSize: typography.body, fontWeight: '700' },
  selectedProviderText: { color: colors.primaryDark },
  input: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: 12, borderWidth: 1, color: colors.ink, fontSize: typography.body, padding: spacing.md },
  keyActions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  secondaryButton: { alignItems: 'center', backgroundColor: colors.primarySoft, borderRadius: 10, flex: 1, padding: spacing.md },
  secondaryButtonText: { color: colors.primaryDark, fontSize: typography.body, fontWeight: '700' },
  removeButton: { alignItems: 'center', backgroundColor: colors.surface, borderColor: colors.border, borderRadius: 10, borderWidth: 1, flex: 1, padding: spacing.md },
  removeButtonText: { color: colors.danger, fontSize: typography.body, fontWeight: '700' },
  hint: { color: colors.muted, fontSize: typography.caption, lineHeight: 18, marginTop: spacing.sm },
  bankOptions: { gap: spacing.sm, paddingBottom: spacing.xs },
  bankOption: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: 18, borderWidth: 1, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  selectedBank: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  bankText: { color: colors.muted, fontSize: typography.caption, fontWeight: '700' },
  selectedBankText: { color: colors.primaryDark },
  contentInput: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: 12, borderWidth: 1, color: colors.ink, fontSize: typography.body, height: 190, padding: spacing.md },
  primaryButton: { alignItems: 'center', backgroundColor: colors.primary, borderRadius: 12, flexDirection: 'row', gap: spacing.sm, justifyContent: 'center', marginTop: spacing.lg, padding: spacing.md },
  disabledButton: { opacity: 0.6 },
  primaryButtonText: { color: '#FFFFFF', fontSize: typography.body, fontWeight: '800' },
  statusBox: { backgroundColor: colors.primarySoft, borderRadius: 10, marginTop: spacing.md, padding: spacing.md },
  errorStatus: { backgroundColor: '#FCE9E8' },
  statusText: { color: colors.primaryDark, fontSize: typography.body, lineHeight: 20 },
  errorText: { color: colors.danger },
});
