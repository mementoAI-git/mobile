/** Matches UIKit's UILongPressGestureRecognizer default. */
export const MESSAGE_LONG_PRESS_MS = 500;
export const QUICK_MESSAGE_REACTIONS = ['💛', '👍', '⚡'] as const;

export interface MessageAnchor { x: number; y: number; width: number; height: number }

export function getMessageMenuPosition(anchor: MessageAnchor, viewport: { width: number; height: number }, menuHeight: number) {
  const gutter = 12;
  const width = Math.min(248, viewport.width - gutter * 2);
  const below = anchor.y + anchor.height + 8;
  const preferredTop = below + menuHeight <= viewport.height - gutter ? below : anchor.y - menuHeight - 8;
  return {
    width,
    left: Math.max(gutter, Math.min(anchor.x + anchor.width - width, viewport.width - width - gutter)),
    top: Math.max(gutter, Math.min(preferredTop, viewport.height - menuHeight - gutter)),
  };
}

/** The tapback capsule: the quick reactions and +, 44pt each, inside 4pt of glass. */
export const MESSAGE_TAPBACK_HEIGHT = 52;
export const MESSAGE_TAPBACK_GAP = 8;
export function getMessageTapbackWidth() {
  return (QUICK_MESSAGE_REACTIONS.length + 1) * 44 + 8;
}

/**
 * Lays out the long-press menu like Messages: the tapback capsule above the message and
 * the actions card below it. When there's no room for that split (the message sits at the
 * top, or the card has to open above it), the capsule stacks on top of the card instead.
 */
export function getMessageMenuLayout(anchor: MessageAnchor, viewport: { width: number; height: number }, cardHeight: number) {
  const gutter = 12;
  const card = getMessageMenuPosition(anchor, viewport, cardHeight);
  const tapbackWidth = Math.min(getMessageTapbackWidth(), viewport.width - gutter * 2);
  const tapbackTop = anchor.y - MESSAGE_TAPBACK_HEIGHT - MESSAGE_TAPBACK_GAP;
  if (card.top >= anchor.y + anchor.height && tapbackTop >= gutter) {
    return {
      split: true as const,
      card,
      tapback: {
        width: tapbackWidth,
        top: tapbackTop,
        left: Math.max(gutter, Math.min(anchor.x + anchor.width - tapbackWidth, viewport.width - tapbackWidth - gutter)),
      },
    };
  }
  const stacked = getMessageMenuPosition(anchor, viewport, cardHeight + MESSAGE_TAPBACK_HEIGHT + MESSAGE_TAPBACK_GAP);
  return { split: false as const, card: stacked, tapback: null };
}

/** Repeating the selected reaction removes it; choosing another replaces it. */
export function toggleMessageReaction(current: string | undefined, next: string): string | undefined {
  return current === next ? undefined : next;
}

/** Only messages the server has saved (Mongo ids) can carry a synced reaction. */
export function isSavedMessageId(id: string | undefined | null): id is string {
  return typeof id === 'string' && /^[a-f0-9]{24}$/i.test(id);
}

export function getMessageReactionKey(userId: string, messageId: string) {
  return JSON.stringify([userId, messageId]);
}
