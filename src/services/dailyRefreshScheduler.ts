import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import { isLocalTimeDue, minutesUntilNextLocalTime } from '../domain/refreshSettings';
import { localOfferRepository } from './offerRepository';
import { useWalletStore } from '../store/useWalletStore';

const DAILY_REFRESH_TASK = 'offer-tracker-daily-refresh';
let scheduleQueue = Promise.resolve();

TaskManager.defineTask(DAILY_REFRESH_TASK, async ({ error }) => {
  if (error) return BackgroundTask.BackgroundTaskResult.Failed;

  const { dailyRefreshEnabled, refreshTime } = useWalletStore.getState();
  if (!dailyRefreshEnabled) return BackgroundTask.BackgroundTaskResult.Success;

  const now = new Date();
  if (!isLocalTimeDue(refreshTime, now)) {
    await configureDailyRefresh(true, refreshTime, now);
    return BackgroundTask.BackgroundTaskResult.Success;
  }

  try {
    localOfferRepository.getOffers();
    await configureDailyRefresh(true, refreshTime, now);
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

export async function configureDailyRefresh(
  enabled: boolean,
  refreshTime: string,
  now = new Date(),
): Promise<void> {
  if (Platform.OS === 'web') return;

  const scheduled = scheduleQueue.then(async () => {
    await BackgroundTask.unregisterTaskAsync(DAILY_REFRESH_TASK);
    if (!enabled) return;

    await BackgroundTask.registerTaskAsync(DAILY_REFRESH_TASK, {
      minimumInterval: minutesUntilNextLocalTime(refreshTime, now),
    });
  });
  scheduleQueue = scheduled.catch(() => undefined);
  await scheduled;
}
