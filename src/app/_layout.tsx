import { Stack, useRouter, useSegments } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { localOfferRepository } from '../services/offerRepository';
import { colors } from '../theme/tokens';
import { useWalletStore } from '../store/useWalletStore';

export default function RootLayout() {
  const router = useRouter();
  const segments = useSegments();
  const [hasLoadedCatalog, setHasLoadedCatalog] = useState(false);
  const hasHydrated = useWalletStore((state) => state.hasHydrated);
  const selectedBankIds = useWalletStore((state) => state.selectedBankIds);
  const hasSkippedOnboarding = useWalletStore((state) => state.hasSkippedOnboarding);

  useEffect(() => {
    let active = true;
    void localOfferRepository.initialize(AsyncStorage).then(() => {
      if (active) setHasLoadedCatalog(true);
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
    <Stack screenOptions={{ contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="offer/[id]" options={{ headerShown: false, presentation: 'card' }} />
    </Stack>
  );
}

const styles = StyleSheet.create({
  loading: {
    alignItems: 'center',
    backgroundColor: colors.background,
    flex: 1,
    justifyContent: 'center',
  },
});
