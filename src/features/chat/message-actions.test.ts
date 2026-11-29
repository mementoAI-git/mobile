import { describe, expect, test } from 'bun:test';
import { getMessageMenuLayout, getMessageMenuPosition, MESSAGE_TAPBACK_HEIGHT, getMessageReactionKey, MESSAGE_LONG_PRESS_MS, QUICK_MESSAGE_REACTIONS, toggleMessageReaction } from './message-actions';

describe('message actions', () => {
  test('uses the Apple hold duration and requested quick reactions', () => {
    expect(MESSAGE_LONG_PRESS_MS).toBe(500);
    expect(QUICK_MESSAGE_REACTIONS).toEqual(['💛', '👍', '⚡']);
  });

  test('opens below a message when there is room', () => {
    expect(getMessageMenuPosition({ x: 160, y: 100, width: 140, height: 50 }, { width: 320, height: 640 }, 172))
      .toEqual({ left: 52, top: 158, width: 248 });
  });

  test('opens above the final message and stays inside the usable screen', () => {
    const menu = getMessageMenuPosition({ x: 170, y: 510, width: 140, height: 60 }, { width: 320, height: 600 }, 172);
    expect(menu.top).toBe(330);
    expect(menu.left + menu.width).toBeLessThanOrEqual(308);
  });

  test('clamps a tall message and narrow viewport within screen edges', () => {
    const menu = getMessageMenuPosition({ x: 0, y: -50, width: 280, height: 700 }, { width: 240, height: 400 }, 210);
    expect(menu).toEqual({ left: 12, top: 12, width: 216 });
  });

  test('splits the tapback above the message and the card below it, like Messages', () => {
    const layout = getMessageMenuLayout({ x: 160, y: 100, width: 140, height: 50 }, { width: 320, height: 640 }, 88);
    expect(layout.split).toBe(true);
    expect(layout.tapback?.top).toBe(100 - MESSAGE_TAPBACK_HEIGHT - 8);
    expect(layout.card.top).toBe(158);
  });

  test('stacks the tapback on the card when the message sits at the top or the bottom', () => {
    expect(getMessageMenuLayout({ x: 160, y: 20, width: 140, height: 50 }, { width: 320, height: 640 }, 88).split).toBe(false);
    const bottom = getMessageMenuLayout({ x: 170, y: 510, width: 140, height: 60 }, { width: 320, height: 600 }, 88);
    expect(bottom.split).toBe(false);
    expect(bottom.card.top + 88 + MESSAGE_TAPBACK_HEIGHT + 8).toBeLessThanOrEqual(510 - 8);
  });

  test('selects, replaces, and removes a reaction, including full-tray emoji', () => {
    expect(toggleMessageReaction(undefined, '💛')).toBe('💛');
    expect(toggleMessageReaction('💛', '⚡')).toBe('⚡');
    expect(toggleMessageReaction('⚡', '⚡')).toBeUndefined();
    expect(toggleMessageReaction('👍', '🦋')).toBe('🦋');
  });

  test('isolates a reaction by account and message without key collisions', () => {
    expect(getMessageReactionKey('a', 'one')).not.toBe(getMessageReactionKey('b', 'one'));
    expect(getMessageReactionKey('a:one', 'two')).not.toBe(getMessageReactionKey('a', 'one:two'));
  });
});
