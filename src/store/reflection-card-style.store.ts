import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

interface ReflectionCardStyleState {
  /**
   * Option B for the reflection page, an experiment (Settings › Preferences): the question
   * large at the top on its artwork's colour. Off by default.
   */
  heroPage: boolean;
  setHeroPage: (heroPage: boolean) => void;
}

export const useReflectionCardStyleStore = create<ReflectionCardStyleState>()(persist((set) => ({
  heroPage: false,
  setHeroPage: (heroPage) => set({ heroPage }),
}), {
  name: 'memento.reflection-card-style',
  storage: createJSONStorage(() => AsyncStorage),
  partialize: (state) => ({ heroPage: state.heroPage }),
}));
