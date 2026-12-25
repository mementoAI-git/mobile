/**
 * Memento can send one reply as a few bubbles: a line of only "---" marks
 * where the next one starts. It is still saved as one message (same as web).
 */
const BREAK = /\n[ \t]*-{3,}[ \t]*(?:\n|$)/g;
/** A break still arriving while the reply types out ("\n-", "\n--"). */
const PARTIAL_BREAK = /\n[ \t]*-{1,3}[ \t]*$/;

export function splitReplyBubbles(text: string): string[] {
  const parts = `\n${text}`.replace(PARTIAL_BREAK, '').split(BREAK);
  return parts.map((part) => part.trim()).filter(Boolean);
}

/** The text as one block, for copying and quoting. */
export function joinReplyBubbles(text: string): string {
  return splitReplyBubbles(text).join('\n\n');
}

/** Where each break sits in the text, so typing can pause between bubbles. */
export function replyBubbleBreaks(text: string): { start: number; end: number }[] {
  return [...text.matchAll(BREAK)].map((match) => ({
    start: match.index ?? 0,
    end: (match.index ?? 0) + match[0].length,
  }));
}

/** True while the visible text has just finished a bubble and the next has not started. */
export function endsAtReplyBreak(text: string): boolean {
  return /\n[ \t]*-{3,}[ \t]*\n?$/.test(text);
}
