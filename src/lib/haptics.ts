/**
 * The app's haptics: expo-haptics behind the person's Haptics preference. Every screen
 * imports this instead of `expo-haptics` (checked by a test), so turning Haptics off in
 * Settings › Preferences silences them all.
 */
import * as ExpoHaptics from 'expo-haptics';
import { useHapticsStore } from '@/store/haptics.store';

export {
  AndroidHaptics,
  ImpactFeedbackStyle,
  NotificationFeedbackType,
} from 'expo-haptics';

const on = () => useHapticsStore.getState().enabled;

export function selectionAsync(): Promise<void> {
  return on() ? ExpoHaptics.selectionAsync() : Promise.resolve();
}

export function impactAsync(style?: ExpoHaptics.ImpactFeedbackStyle): Promise<void> {
  return on() ? ExpoHaptics.impactAsync(style) : Promise.resolve();
}

export function notificationAsync(type?: ExpoHaptics.NotificationFeedbackType): Promise<void> {
  return on() ? ExpoHaptics.notificationAsync(type) : Promise.resolve();
}

export function performAndroidHapticsAsync(type: ExpoHaptics.AndroidHaptics): Promise<void> {
  return on() ? ExpoHaptics.performAndroidHapticsAsync(type) : Promise.resolve();
}
