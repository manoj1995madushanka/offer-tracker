import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import type { AiProvider } from './aiOfferExtractor';

const webSessionKeys: Partial<Record<AiProvider, string>> = {};
const storageKey = (provider: AiProvider) => `offer-tracker.ai-key.${provider}`;

export const getProviderKey = (provider: AiProvider): Promise<string | null> =>
  Platform.OS === 'web'
    ? Promise.resolve(webSessionKeys[provider] ?? null)
    : SecureStore.getItemAsync(storageKey(provider));

export const saveProviderKey = async (provider: AiProvider, apiKey: string): Promise<void> => {
  const value = apiKey.trim();
  if (!value) throw new Error('API key is required.');
  if (Platform.OS === 'web') {
    webSessionKeys[provider] = value;
    return;
  }
  await SecureStore.setItemAsync(storageKey(provider), value);
};

export const removeProviderKey = async (provider: AiProvider): Promise<void> => {
  if (Platform.OS === 'web') {
    delete webSessionKeys[provider];
    return;
  }
  await SecureStore.deleteItemAsync(storageKey(provider));
};
