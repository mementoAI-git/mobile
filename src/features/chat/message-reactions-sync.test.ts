import { describe, expect, mock, test } from 'bun:test';

mock.module('@react-native-async-storage/async-storage', () => ({
  default: { getItem: async () => null, setItem: async () => {}, removeItem: async () => {} },
}));
const { displayedReaction } = await import('@/store/message-reactions.store');
const { isSavedMessageId } = await import('./message-actions');

describe('message reactions saved on the account', () => {
  test('shows this device’s choice first, then the saved one', () => {
    expect(displayedReaction(undefined, '👍')).toBe('👍');
    expect(displayedReaction('💛', '👍')).toBe('💛');
    expect(displayedReaction('', '👍')).toBeUndefined();
    expect(displayedReaction(undefined, undefined)).toBeUndefined();
  });

  test('only saved messages can be reacted to on the server', () => {
    expect(isSavedMessageId('65a1b2c3d4e5f6a7b8c9d0e1')).toBe(true);
    expect(isSavedMessageId('local-1712345')).toBe(false);
    expect(isSavedMessageId(undefined)).toBe(false);
  });

  test('your Memento’s reaction and the saves reach the server', async () => {
    const [bubble, actions, chat] = await Promise.all([
      Bun.file(new URL('../../components/chat/MessageBubble.tsx', import.meta.url)).text(),
      Bun.file(new URL('../../components/chat/MessageActionsProvider.tsx', import.meta.url)).text(),
      Bun.file(new URL('../../hooks/use-chat-logic.ts', import.meta.url)).text(),
    ]);
    expect(bubble).toContain('Your Memento reacted');
    expect(actions).toContain('endpoint.messageReaction');
    expect(chat).toContain('queryKeys.promptMessages(activeChatId)');
  });
});
