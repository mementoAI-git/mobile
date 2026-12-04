function startOfLocalDay(value: string | Date) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function getChatDayLabel(timestamp: string, now = new Date()) {
  const messageDay = startOfLocalDay(timestamp);
  const today = startOfLocalDay(now);
  if (!messageDay || !today) return '';

  const dayDifference = Math.round((today.getTime() - messageDay.getTime()) / 86_400_000);
  if (dayDifference === 0) return 'Today';
  if (dayDifference === 1) return 'Yesterday';

  return messageDay.toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function shouldShowChatDaySeparator(
  previousTimestamp: string | undefined,
  currentTimestamp: string | undefined,
) {
  if (!currentTimestamp) return false;
  if (!previousTimestamp) return true;

  const previousDay = startOfLocalDay(previousTimestamp);
  const currentDay = startOfLocalDay(currentTimestamp);
  if (!previousDay || !currentDay) return false;
  return previousDay.getTime() !== currentDay.getTime();
}

/** Replies this close together from the same sender read as one run (Messages-style). */
export const CHAT_GROUP_WINDOW_MS = 3 * 60 * 1000;

type GroupableMessage = { role?: string; created_at?: string; createdAt?: string; voice_boundary?: unknown } | null | undefined;

/**
 * True when `next` continues `message`'s run: same sender, within CHAT_GROUP_WINDOW_MS,
 * and no voice divider between. A message that continues into the next one sits closer
 * to it and leaves its time to the last message of the run.
 */
export function continuesChatRun(message: GroupableMessage, next: GroupableMessage): boolean {
  if (!message || !next || message.voice_boundary || next.voice_boundary) return false;
  const isUser = (role?: string) => role === 'user';
  if (isUser(message.role) !== isUser(next.role)) return false;
  const at = Date.parse(message.created_at ?? message.createdAt ?? '');
  const nextAt = Date.parse(next.created_at ?? next.createdAt ?? '');
  if (!Number.isFinite(at) || !Number.isFinite(nextAt)) return false;
  return nextAt >= at && nextAt - at <= CHAT_GROUP_WINDOW_MS;
}
