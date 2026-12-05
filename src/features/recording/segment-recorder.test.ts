// @ts-nocheck
import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';

const { levelFromSamples, SEGMENT_BYTES, RECORDING_BIT_RATE } = await import('./segment-recorder');

test('waveform level: silence is 0, full scale is 1, on a -60 dB floor', () => {
  expect(levelFromSamples(new Float32Array(0))).toBe(0);
  expect(levelFromSamples(new Float32Array(160))).toBe(0);
  expect(levelFromSamples(new Float32Array(160).fill(1))).toBe(1);
  // -30 dBFS sits halfway.
  expect(levelFromSamples(new Float32Array(160).fill(10 ** (-30 / 20)))).toBeCloseTo(0.5, 5);
});

test('segments finish about every minute, so a crash loses at most that', () => {
  const secondsPerSegment = SEGMENT_BYTES / (RECORDING_BIT_RATE / 8);
  expect(secondsPerSegment).toBeGreaterThanOrEqual(45);
  expect(secondsPerSegment).toBeLessThanOrEqual(75);
  // RNAudioAPI advises at least 200 KB per M4A segment.
  expect(SEGMENT_BYTES).toBeGreaterThanOrEqual(200_000);
});

test('the iOS join module copies AAC without re-encoding and skips unreadable segments', () => {
  const swift = readFileSync('modules/memento-recording-files/ios/MementoRecordingFilesModule.swift', 'utf8');
  expect(swift).toContain('AVAssetExportPresetPassthrough');
  expect(swift).toContain('else { continue }');
});

test('never changes or switches off an audio session it did not set up (a voice call)', () => {
  const source = readFileSync('src/features/recording/segment-recorder.ts', 'utf8');
  const start = source.slice(source.indexOf('async start()'));
  expect(start.indexOf('isRecordingOngoing()')).toBeLessThan(start.indexOf('setAudioSessionOptions'));
  expect(source).toContain('if (!ownsSession || options?.keepSession) return;');
});
