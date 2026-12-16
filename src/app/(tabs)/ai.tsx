import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AiOfferError, type AiProvider } from '../../services/aiOfferExtractor';
import { getProviderKey, removeProviderKey, saveProviderKey } from '../../services/aiProviderKeyStore';
import { refreshOffersFromText } from '../../services/offerRefreshService';
import { colors, spacing, typography } from '../../theme/tokens';

const providers: { id: AiProvider; label: string }[] = [
  { id: 'openai', label: 'OpenAI' },
  { id: 'claude', label: 'Claude' },
  { id: 'gemini', label: 'Gemini' },
];

export default function AiSetupScreen() {
  const [provider, setProvider] = useState<AiProvider>('openai');
  const [apiKey, setApiKey] = useState('');
  const [pageContent, setPageContent] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ kind: 'success' | 'error'; message: string }>();

  useEffect(() => {
    let active = true;
    setApiKey('');
    void getProviderKey(provider)
      .then((key) => { if (active) setApiKey(key ?? ''); })
      .catch(() => { if (active) setStatus({ kind: 'error', message: 'Could not load the saved API key.' }); });
    return () => { active = false; };
  }, [provider]);

  const saveKey = async () => {
    try {
      await saveProviderKey(provider, apiKey);
      setStatus({
        kind: 'success',
        message: Platform.OS === 'web'
          ? 'API key saved for this browser session only.'
          : 'API key saved securely on this device.',
      });
    } catch {
      setStatus({ kind: 'error', message: 'Could not save the API key. Check your device storage settings.' });
    }
  };

  const clearKey = async () => {
    try {
      await removeProviderKey(provider);
      setApiKey('');
      setStatus({ kind: 'success', message: 'Saved API key removed.' });
    } catch {
      setStatus({ kind: 'error', message: 'Could not remove the saved API key.' });
    }
  };

  const refresh = async () => {
    setBusy(true);
    setStatus(undefined);
    try {
      const count = await refreshOffersFromText(provider, apiKey, pageContent);
      setStatus({
        kind: 'success',
        message: `Refresh complete: ${count} validated ${count === 1 ? 'offer was' : 'offers were'} added or updated.`,
      });
    } catch (error) {
      setStatus({
        kind: 'error',
        message: error instanceof AiOfferError ? error.message : 'Offer refresh failed. No offers were updated.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.eyebrow}>AI OFFER EXTRACTION</Text>
        <Text style={styles.heading}>Provider setup</Text>
        <Text style={styles.intro}>
          Choose a provider, save your own API key, then paste relevant promotion text to extract offers.
          The pasted text and the supported bank/card reference list are sent directly to that provider.
        </Text>

        <Text style={styles.label}>AI PROVIDER</Text>
        <View style={styles.providerOptions}>
          {providers.map((item) => (
            <Pressable
              key={item.id}
              accessibilityRole="radio"
              accessibilityState={{ selected: provider === item.id }}
              onPress={() => { setProvider(item.id); setStatus(undefined); }}
              style={[styles.providerOption, provider === item.id && styles.selectedProvider]}
            >
              <Text style={[styles.providerText, provider === item.id && styles.selectedProviderText]}>
                {item.label}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.label}>API KEY</Text>
        <TextInput
          accessibilityLabel={`${providers.find((item) => item.id === provider)?.label} API key`}
          autoCapitalize="none"
          autoCorrect={false}
          onChangeText={setApiKey}
          placeholder="Paste your provider API key"
          placeholderTextColor={colors.muted}
          secureTextEntry
          style={styles.keyInput}
          value={apiKey}
        />
        <View style={styles.keyActions}>
          <Pressable onPress={() => { void saveKey(); }} style={styles.saveButton}>
            <Text style={styles.saveButtonText}>Save key</Text>
          </Pressable>
          <Pressable onPress={() => { void clearKey(); }} style={styles.clearButton}>
            <Text style={styles.clearButtonText}>Remove key</Text>
          </Pressable>
        </View>
        <Text style={styles.hint}>
          iOS and Android store keys in OS-backed secure storage. Web keys stay in memory for this session and are never persisted.
        </Text>

        <Text style={styles.label}>PROMOTION PAGE TEXT</Text>
        <TextInput
          accessibilityLabel="Promotion page text"
          multiline
          maxLength={40000}
          onChangeText={setPageContent}
          placeholder="Paste only the relevant bank promotion text here"
          placeholderTextColor={colors.muted}
          style={styles.contentInput}
          textAlignVertical="top"
          value={pageContent}
        />
        <Text style={styles.characterCount}>{pageContent.length.toLocaleString()} / 40,000 characters</Text>

        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={() => { void refresh(); }}
          style={[styles.refreshButton, busy && styles.disabledButton]}
        >
          <Ionicons name="sparkles-outline" size={18} color="#FFFFFF" />
          <Text style={styles.refreshButtonText}>{busy ? 'Extracting offers…' : 'Extract & refresh offers'}</Text>
        </Pressable>

        {status ? (
          <View style={[styles.statusBox, status.kind === 'error' && styles.errorStatus]}>
            <Text style={[styles.statusText, status.kind === 'error' && styles.errorText]}>
              {status.message}
            </Text>
          </View>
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
    padding: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  eyebrow: {
    color: colors.primary,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.1,
  },
  heading: {
    color: colors.ink,
    fontSize: typography.title,
    fontWeight: '800',
    marginTop: 5,
  },
  intro: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 20,
    marginBottom: spacing.lg,
    marginTop: spacing.sm,
  },
  label: {
    color: colors.ink,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
    marginBottom: spacing.sm,
    marginTop: spacing.md,
  },
  providerOptions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  providerOption: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    flex: 1,
    paddingVertical: spacing.md,
  },
  selectedProvider: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  providerText: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: '700',
  },
  selectedProviderText: {
    color: colors.primaryDark,
  },
  keyInput: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    color: colors.ink,
    fontSize: 14,
    padding: spacing.md,
  },
  keyActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  saveButton: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: 10,
    flex: 1,
    padding: spacing.sm,
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  clearButton: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 10,
    borderWidth: 1,
    flex: 1,
    padding: spacing.sm,
  },
  clearButtonText: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: '700',
  },
  hint: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: 16,
    marginTop: spacing.sm,
  },
  contentInput: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    color: colors.ink,
    fontSize: 13,
    height: 190,
    lineHeight: 19,
    padding: spacing.md,
  },
  characterCount: {
    color: colors.muted,
    fontSize: 10,
    marginTop: spacing.xs,
    textAlign: 'right',
  },
  refreshButton: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: 13,
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'center',
    marginTop: spacing.lg,
    padding: spacing.md,
  },
  disabledButton: {
    opacity: 0.6,
  },
  refreshButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  statusBox: {
    backgroundColor: colors.primarySoft,
    borderRadius: 12,
    marginTop: spacing.md,
    padding: spacing.md,
  },
  errorStatus: {
    backgroundColor: '#FFF0ED',
  },
  statusText: {
    color: colors.primaryDark,
    fontSize: 12,
    lineHeight: 18,
  },
  errorText: {
    color: '#A63224',
  },
});
