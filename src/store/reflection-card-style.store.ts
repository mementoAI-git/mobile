import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

interface ReflectionCardStyleState {
  /**
   * Option B for the Topics "Continue reflecting" card, an experiment beside the
   * current card (Settings › Preferences). Off by default.
   */
  bold: boolean;
  setBold: (bold: boolean) => void;
  /** Option B for the reflection page: the question large over its artwork at the top. Off by default. */
  heroPage: boolean;
  setHeroPage: (heroPage: boolean) => void;
}

export const useReflectionCardStyleStore = create<ReflectionCardStyleState>()(persist((set) => ({
  bold: false,
  setBold: (bold) => set({ bold }),
  heroPage: false,
  setHeroPage: (heroPage) => set({ heroPage }),
}), {
  name: 'memento.reflection-card-style',
  storage: createJSONStorage(() => AsyncStorage),
  partialize: (state) => ({ bold: state.bold, heroPage: state.heroPage }),
}));
