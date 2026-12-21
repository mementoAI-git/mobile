import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { formatRecordingTime, hearsNothing, pushLevel } from './recording-bar';

test('time reads 0:07 and 12:05', () => {
  expect(formatRecordingTime(7)).toBe('0:07');
  expect(formatRecordingTime(725)).toBe('12:05');
});

test('keeps the latest levels, within 0 and 1', () => {
  expect(pushLevel([0.2], 4)).toEqual([0.2, 1]);
  expect(pushLevel([], -1)).toEqual([0]);
  const full = Array.from({ length: 260 }, (_, index) => index / 260);
  const next = pushLevel(full, 0.5);
  expect(next).toHaveLength(260);
  expect(next[0]).toBe(full[1]);
});

test('says so when nothing has been heard for a few seconds, and never once something has', () => {
  expect(hearsNothing(2, false)).toBe(false);
  expect(hearsNothing(4, false)).toBe(true);
  expect(hearsNothing(60, true)).toBe(false);
});

test('the row replaces the input while dictating, without unmounting it', () => {
  const input = readFileSync('src/components/chat/ChatInput.tsx', 'utf8');
  expect(input).toContain('<ChatRecordingBar');
  expect(input).toContain('isDictating && styles.inputRowHidden');
  expect(input.match(/<TextInput\n/g)).toHaveLength(1);
});
