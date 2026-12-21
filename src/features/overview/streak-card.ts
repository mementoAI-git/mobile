import type { AccountWeekDay } from '@/features/account/account-overview';

/** The streak card's words. Opening the app doesn't count, so a new streak says what does. */
export function streakCardCopy(streak: number, days: Pick<AccountWeekDay, 'isCompleted'>[]) {
  if (streak <= 0) {
    return {
      lead: 'Save, answer or talk today',
      count: 'Start a streak',
      accessibilityLabel: 'No streak yet. Save a story, answer a prompt or talk with Memento today to start one.',
    };
  }
  const count = `${streak.toLocaleString('en-US')} ${streak === 1 ? 'day' : 'days in a row'}`;
  const active = days.filter((day) => day.isCompleted).length;
  return {
    lead: 'Your last seven days',
    count,
    accessibilityLabel: `Your streak: ${count}. Active on ${active} ${active === 1 ? 'day' : 'days'} of the last seven.`,
  };
}
