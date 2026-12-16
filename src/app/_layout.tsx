import { Stack, useRouter, useSegments } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { configureDailyRefresh } from '../services/dailyRefreshScheduler';
import { colors } from '../theme/tokens';
import { useWalletStore } from '../store/useWalletStore';

export default function RootLayout() {
  const router = useRouter();
  const segments = useSegments();
  const hasHydrated = useWalletStore((state) => state.hasHydrated);
  const selectedBankIds = useWalletStore((state) => state.selectedBankIds);
  const hasSkippedOnboarding = useWalletStore((state) => state.hasSkippedOnboarding);
  const dailyRefreshEnabled = useWalletStore((state) => state.dailyRefreshEnabled);
  const refreshTime = useWalletStore((state) => state.refreshTime);

  useEffect(() => {
    if (!hasHydrated) return;
    void configureDailyRefresh(dailyRefreshEnabled, refreshTime).catch(() => undefined);
  }, [dailyRefreshEnabled, hasHydrated, refreshTime]);

  useEffect(() => {
    if (!hasHydrated) return;
    const onWalletScreen = segments.includes('wallet');
    if (selectedBankIds.length === 0 && !hasSkippedOnboarding && !onWalletScreen) {
      router.replace('/(tabs)/wallet');
    }
  }, [hasHydrated, hasSkippedOnboarding, router, segments, selectedBankIds.length]);

  if (!hasHydrated) {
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
