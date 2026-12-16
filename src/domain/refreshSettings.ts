export interface DailyRefreshSettings {
  dailyRefreshEnabled: boolean;
  refreshTime: string;
}

export function persistDailyRefreshSettings(settings: DailyRefreshSettings): DailyRefreshSettings {
  return parseDailyRefreshSettings(settings);
}

export const defaultDailyRefreshSettings: DailyRefreshSettings = {
  dailyRefreshEnabled: false,
  refreshTime: '00:00',
};

export function isValidLocalTime(value: unknown): value is string {
  return typeof value === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function parseDailyRefreshSettings(
  value: unknown,
  fallback: DailyRefreshSettings = defaultDailyRefreshSettings,
): DailyRefreshSettings {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return fallback;

  const settings = value as Record<string, unknown>;
  return {
    dailyRefreshEnabled: typeof settings.dailyRefreshEnabled === 'boolean'
      ? settings.dailyRefreshEnabled
      : fallback.dailyRefreshEnabled,
    refreshTime: isValidLocalTime(settings.refreshTime) ? settings.refreshTime : fallback.refreshTime,
  };
}

export function updateDailyRefreshSettings(
  current: DailyRefreshSettings,
  update: Partial<DailyRefreshSettings>,
): DailyRefreshSettings {
  return parseDailyRefreshSettings(update, current);
}

export function minutesUntilNextLocalTime(time: string, now: Date): number {
  if (!isValidLocalTime(time)) return 24 * 60;

  const [hours, minutes] = time.split(':').map(Number);
  const target = new Date(now);
  target.setHours(hours, minutes, 0, 0);
  if (target <= now) target.setDate(target.getDate() + 1);
  return Math.max(15, Math.ceil((target.getTime() - now.getTime()) / 60_000));
}

export function isLocalTimeDue(time: string, now: Date): boolean {
  if (!isValidLocalTime(time)) return false;
  const [hours, minutes] = time.split(':').map(Number);
  return now.getHours() * 60 + now.getMinutes() >= hours * 60 + minutes;
}
