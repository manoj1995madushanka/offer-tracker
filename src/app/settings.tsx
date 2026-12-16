import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing, typography } from '../theme/tokens';
import { useWalletStore } from '../store/useWalletStore';

const isValidTime = (time: string) => {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
  return Boolean(match);
};

export default function SettingsScreen() {
  const router = useRouter();
  const savedTime = useWalletStore((state) => state.dailyRefreshTime);
  const setDailyRefreshTime = useWalletStore((state) => state.setDailyRefreshTime);
  const [time, setTime] = useState(savedTime);
  const [saved, setSaved] = useState(false);
  const isTimeValid = isValidTime(time);

  const saveTime = () => {
    if (!isTimeValid) return;
    setDailyRefreshTime(time);
    setSaved(true);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Pressable accessibilityLabel="Back to offers" accessibilityRole="button" onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={20} color={colors.primary} />
          <Text style={styles.eyebrow}>REFRESH SETTINGS</Text>
        </Pressable>
        <Text style={styles.heading}>Daily refresh time</Text>
        <Text style={styles.subtitle}>
          Choose when the app should try to refresh offers each day. The default is local midnight.
        </Text>

        <View style={styles.settingCard}>
          <Text style={styles.label}>PREFERRED LOCAL TIME</Text>
          <View style={styles.inputRow}>
            <Ionicons name="alarm-outline" size={20} color={colors.muted} />
            <TextInput
              accessibilityLabel="Daily refresh time in 24-hour format"
              accessibilityHint="Enter a local time from 00:00 to 23:59"
              keyboardType="numbers-and-punctuation"
              maxLength={5}
              onChangeText={(value) => {
                setTime(value);
                setSaved(false);
              }}
              placeholder="00:00"
              placeholderTextColor={colors.muted}
              style={styles.timeInput}
              value={time}
            />
            <Text style={styles.localTime}>LOCAL TIME</Text>
          </View>
          {!isTimeValid ? (
            <Text accessibilityLiveRegion="polite" style={styles.validationError}>
              Enter a valid 24-hour time, for example 00:00 or 18:30.
            </Text>
          ) : null}
          <Pressable
            accessibilityRole="button"
            disabled={!isTimeValid}
            onPress={saveTime}
            style={[styles.saveButton, !isTimeValid && styles.saveButtonDisabled]}
          >
            <Text style={styles.saveButtonText}>Save refresh time</Text>
          </Pressable>
          {saved ? (
            <Text accessibilityLiveRegion="polite" style={styles.savedMessage}>
              Daily refresh preference saved for {time}.
            </Text>
          ) : null}
        </View>

        <View style={styles.notice}>
          <Ionicons name="information-circle-outline" size={19} color={colors.primary} />
          <Text style={styles.noticeText}>
            This time is a preference, not a guarantee. Your device may delay background work, and this
            version needs an AI provider configured on the server before live offer refresh can run.
            Provider credentials should never be entered into the app.
          </Text>
        </View>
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
  backButton: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    flexDirection: 'row',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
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
    marginTop: spacing.md,
  },
  subtitle: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 20,
    marginTop: spacing.xs,
  },
  settingCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 18,
    borderWidth: 1,
    marginTop: spacing.xl,
    padding: spacing.lg,
  },
  label: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  inputRow: {
    alignItems: 'center',
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  timeInput: {
    color: colors.ink,
    flex: 1,
    fontSize: 23,
    fontWeight: '800',
    paddingVertical: spacing.md,
  },
  localTime: {
    color: colors.muted,
    fontSize: 9,
    fontWeight: '800',
  },
  validationError: {
    color: colors.danger,
    fontSize: 11,
    marginTop: spacing.sm,
  },
  saveButton: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: 12,
    marginTop: spacing.lg,
    padding: spacing.md,
  },
  saveButtonDisabled: {
    opacity: 0.5,
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  savedMessage: {
    color: colors.primaryDark,
    fontSize: 12,
    marginTop: spacing.md,
    textAlign: 'center',
  },
  notice: {
    alignItems: 'flex-start',
    backgroundColor: colors.primarySoft,
    borderRadius: 14,
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.lg,
    padding: spacing.md,
  },
  noticeText: {
    color: colors.primaryDark,
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
  },
});
