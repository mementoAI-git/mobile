import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { formatRecordingTime } from './recording-time';

test('recording time reads like iOS: m:ss, then h:mm:ss', () => {
  expect(formatRecordingTime(0)).toBe('0:00');
  expect(formatRecordingTime(6.9)).toBe('0:06');
  expect(formatRecordingTime(259)).toBe('4:19');
  expect(formatRecordingTime(3725)).toBe('1:02:05');
  expect(formatRecordingTime(-3)).toBe('0:00');
});

test('the iOS 26 dictation panel is SwiftUI glass with cancel, live waveform and stop', () => {
  const panel = readFileSync('src/components/editor/StoryRecordingPanel.ios.tsx', 'utf8');
  expect(panel).toContain("glassEffect({ glass: { variant: 'regular' }, shape: 'capsule' })");
  expect(panel).toContain("symbolEffect({ effect: 'pulse' })");
  expect(panel).toContain('<Capsule');
  expect(panel).toContain("accessibilityLabel('Discard dictation')");
  expect(panel).toContain("accessibilityLabel('Finish dictation')");
});
