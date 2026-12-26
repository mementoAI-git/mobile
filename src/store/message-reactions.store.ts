import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

interface MessageReactionsState {
  /**
   * The member's reactions chosen on this device, by message key (keys include
   * the account). Shown straight away; saved messages also carry them from the
   * server, which is what other devices and web read. '' marks a removed one.
   */
  reactions: Record<string, string>;
  setReaction: (key: string, emoji: string | null) => void;
  forget: (key: string) => void;
}

export const useMessageReactionsStore = create<MessageReactionsState>()(persist((set) => ({
  reactions: {},
  setReaction: (key, emoji) => set((state) => ({ reactions: { ...state.reactions, [key]: emoji ?? '' } })),
  forget: (key) => set((state) => {
    const reactions = { ...state.reactions };
    delete reactions[key];
    return { reactions };
  }),
}), {
  name: 'memento.message-reactions',
  storage: createJSONStorage(() => AsyncStorage),
  partialize: (state) => ({ reactions: state.reactions }),
}));

/** This device's choice if there is one, else the saved one. */
export function displayedReaction(local: string | undefined, saved: string | undefined): string | undefined {
  if (local === undefined) return saved || undefined;
  return local || undefined;
}
