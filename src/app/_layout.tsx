import { Stack, useRouter, useSegments } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { localOfferRepository } from '../services/offerRepository';
import { useOfferCatalogStore } from '../store/useOfferCatalogStore';
import { colors } from '../theme/tokens';
import { useWalletStore } from '../store/useWalletStore';

export default function RootLayout() {
  const router = useRouter();
  const segments = useSegments();
  const [hasLoadedCatalog, setHasLoadedCatalog] = useState(false);
  const [catalogLoadError, setCatalogLoadError] = useState<string | null>(null);
  const hasHydrated = useWalletStore((state) => state.hasHydrated);
  const selectedBankIds = useWalletStore((state) => state.selectedBankIds);
  const hasSkippedOnboarding = useWalletStore((state) => state.hasSkippedOnboarding);

  useEffect(() => {
    let active = true;
    void localOfferRepository.initialize(AsyncStorage)
      .then(() => {
        if (active) {
          useOfferCatalogStore.getState().syncFromRepository();
          setHasLoadedCatalog(true);
        }
      })
      .catch((error: unknown) => {
        if (!active) return;
        setCatalogLoadError(error instanceof Error
          ? error.message
          : 'Saved offers could not be loaded. Showing sample offers instead.');
        setHasLoadedCatalog(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hasHydrated) return;
    const onWalletScreen = segments.includes('wallet');
    if (selectedBankIds.length === 0 && !hasSkippedOnboarding && !onWalletScreen) {
      router.replace('/(tabs)/wallet');
    }
  }, [hasHydrated, hasSkippedOnboarding, router, segments, selectedBankIds.length]);

  if (!hasHydrated || !hasLoadedCatalog) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {catalogLoadError ? (
        <Text accessibilityRole="alert" style={styles.catalogWarning}>
          Could not load the saved offer catalog ({catalogLoadError}). Showing sample offers.
        </Text>
      ) : null}
      <Stack screenOptions={{ contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="offer/[id]" options={{ headerShown: false, presentation: 'card' }} />
      </Stack>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.background,
    flex: 1,
  },
  catalogWarning: {
    backgroundColor: '#FFF4D6',
    color: '#674D00',
    padding: 10,
    textAlign: 'center',
  },
  loading: {
    alignItems: 'center',
    backgroundColor: colors.background,
    flex: 1,
    justifyContent: 'center',
  },
});
