import assert from 'node:assert/strict';
import test from 'node:test';
import {
  defaultDailyRefreshSettings,
  isLocalTimeDue,
  isValidLocalTime,
  minutesUntilNextLocalTime,
  parseDailyRefreshSettings,
  persistDailyRefreshSettings,
  updateDailyRefreshSettings,
} from './refreshSettings';

test('validates 24-hour local times', () => {
  assert.equal(isValidLocalTime('00:00'), true);
  assert.equal(isValidLocalTime('23:59'), true);
  assert.equal(isValidLocalTime('24:00'), false);
  assert.equal(isValidLocalTime('8:00'), false);
  assert.equal(isValidLocalTime('08:60'), false);
});

test('parses persisted refresh settings and falls back for invalid fields', () => {
  assert.deepEqual(parseDailyRefreshSettings({
    dailyRefreshEnabled: true,
    refreshTime: '19:45',
  }), {
    dailyRefreshEnabled: true,
    refreshTime: '19:45',
  });
  assert.deepEqual(parseDailyRefreshSettings({
    dailyRefreshEnabled: true,
    refreshTime: '25:00',
  }), {
    dailyRefreshEnabled: true,
    refreshTime: defaultDailyRefreshSettings.refreshTime,
  });
  assert.deepEqual(parseDailyRefreshSettings(null), defaultDailyRefreshSettings);
});

test('persists both refresh settings', () => {
  assert.deepEqual(persistDailyRefreshSettings({
    dailyRefreshEnabled: true,
    refreshTime: '21:10',
  }), {
    dailyRefreshEnabled: true,
    refreshTime: '21:10',
  });
});

test('partial settings updates preserve other valid settings and reject invalid time', () => {
  const current = { dailyRefreshEnabled: true, refreshTime: '07:30' };
  assert.deepEqual(updateDailyRefreshSettings(current, { refreshTime: '09:15' }), {
    dailyRefreshEnabled: true,
    refreshTime: '09:15',
  });
  assert.deepEqual(updateDailyRefreshSettings(current, { refreshTime: '9:15' }), current);
  assert.deepEqual(updateDailyRefreshSettings(current, { dailyRefreshEnabled: false }), {
    dailyRefreshEnabled: false,
    refreshTime: '07:30',
  });
});

test('calculates the next local run while respecting the OS minimum interval', () => {
  const before = new Date(2026, 11, 16, 7, 45, 0);
  const after = new Date(2026, 11, 16, 8, 15, 0);

  assert.equal(minutesUntilNextLocalTime('08:00', before), 15);
  assert.equal(minutesUntilNextLocalTime('08:00', after), 23 * 60 + 45);
  assert.equal(isLocalTimeDue('08:00', before), false);
  assert.equal(isLocalTimeDue('08:00', after), true);
});
