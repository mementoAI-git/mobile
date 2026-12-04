import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

interface HapticsPreferenceState {
  /** Vibration feedback on taps and actions (Settings › Preferences › Haptics). On by default. */
  enabled: boolean;
  setEnabled: (enabled: boolean) => void;
}

export const useHapticsStore = create<HapticsPreferenceState>()(persist((set) => ({
  enabled: true,
  setEnabled: (enabled) => set({ enabled }),
}), {
  name: 'memento.haptics',
  storage: createJSONStorage(() => AsyncStorage),
  partialize: (state) => ({ enabled: state.enabled }),
}));
