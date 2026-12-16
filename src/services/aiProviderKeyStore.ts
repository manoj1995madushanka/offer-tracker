import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import type { AiProvider } from './aiOfferExtractor';

const webSessionKeys: Partial<Record<AiProvider, string>> = {};
const storageKey = (provider: AiProvider): string => `offer-tracker.ai-key.${provider}`;

export async function getProviderKey(provider: AiProvider): Promise<string | null> {
  if (Platform.OS === 'web') return webSessionKeys[provider] ?? null;
  return SecureStore.getItemAsync(storageKey(provider));
}

export async function saveProviderKey(provider: AiProvider, apiKey: string): Promise<void> {
  const normalizedKey = apiKey.trim();
  if (!normalizedKey) throw new Error('API key is required.');
  if (Platform.OS === 'web') {
    webSessionKeys[provider] = normalizedKey;
    return;
  }
  await SecureStore.setItemAsync(storageKey(provider), normalizedKey);
}

export async function removeProviderKey(provider: AiProvider): Promise<void> {
  if (Platform.OS === 'web') {
    delete webSessionKeys[provider];
    return;
  }
  await SecureStore.deleteItemAsync(storageKey(provider));
}
