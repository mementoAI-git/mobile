import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { deriveStreakWeek } from '@/features/account/account-overview';
import { streakCardCopy } from './streak-card';

const week = (active: number) => Array.from({ length: 7 }, (_, index) => ({ isCompleted: index < active }));

test('counts the days in a row, and invites a first one', () => {
  expect(streakCardCopy(3, week(3))).toMatchObject({ lead: 'This week', count: '3 days in a row', accessibilityLabel: 'Your streak: 3 days in a row. Active on 3 days of the last seven.' });
  expect(streakCardCopy(1, week(1))).toMatchObject({ count: '1 day' });
  expect(streakCardCopy(1200, week(7)).count).toBe('1,200 days in a row');
  expect(streakCardCopy(0, week(0))).toMatchObject({ count: 'Start a streak' });
});

test('a streak that started last week still shows in full on a Monday', () => {
  const monday = new Date(2026, 11, 21, 9);
  const days = deriveStreakWeek(monday, 3, monday.toISOString(), 'last-seven');
  expect(days.map((day) => day.date)).toEqual([15, 16, 17, 18, 19, 20, 21]);
  expect(days.map((day) => day.label)).toEqual(['Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Mon']);
  expect(days.filter((day) => day.isCompleted).map((day) => day.date)).toEqual([19, 20, 21]);
  expect(days[6].isToday).toBe(true);
});

test('Overview shows the streak as a pill under the greeting, not a count in the header', () => {
  const screen = readFileSync('app/(tabs)/overview/index.tsx', 'utf8');
  expect(screen).toContain('showStreak={false}');
  expect(screen.indexOf('<StreakPill')).toBeGreaterThan(screen.indexOf('<OverviewGreeting'));
  expect(screen.indexOf('<StreakPill')).toBeLessThan(screen.indexOf('<OverviewCaptureCard'));
  // The seven-day strip moved into the Account page's streak card.
  expect(readFileSync('src/components/account/WeeklyProgressCard.tsx', 'utf8')).toContain('<StreakDays days={weekDays} />');
});
