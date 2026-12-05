import { beforeEach, describe, expect, mock, test } from 'bun:test';
import { execSync } from 'node:child_process';

const calls: string[] = [];
mock.module('expo-haptics', () => ({
  selectionAsync: async () => { calls.push('selection'); },
  impactAsync: async () => { calls.push('impact'); },
  notificationAsync: async () => { calls.push('notification'); },
  performAndroidHapticsAsync: async () => { calls.push('android'); },
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
  AndroidHaptics: {},
}));
mock.module('@react-native-async-storage/async-storage', () => ({
  default: { getItem: async () => null, setItem: async () => {}, removeItem: async () => {} },
}));

const Haptics = await import('./haptics');
const { useHapticsStore } = await import('@/store/haptics.store');

beforeEach(() => { calls.length = 0; });

describe('Haptics preference', () => {
  test('on by default: taps are felt', async () => {
    useHapticsStore.setState({ enabled: true });
    await Haptics.selectionAsync();
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    expect(calls).toEqual(['selection', 'impact', 'notification']);
  });
  test('turned off in Settings › Preferences: nothing is felt', async () => {
    useHapticsStore.setState({ enabled: false });
    await Haptics.selectionAsync();
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    expect(calls).toEqual([]);
  });
  test('every screen uses the preference-aware wrapper, never expo-haptics directly', () => {
    const direct = execSync(
      "grep -rln \"from 'expo-haptics'\\|require('expo-haptics')\" app src --include='*.ts' --include='*.tsx' || true",
      { encoding: 'utf8' },
    ).split('\n').filter((file) => file && file !== 'src/lib/haptics.ts' && !file.endsWith('.test.ts') && !file.endsWith('.test.tsx'));
    expect(direct).toEqual([]);
  });
});
