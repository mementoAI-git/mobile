import { describe, expect, test } from 'bun:test';
import { nextDeckIndex } from './reflection-deck';

describe('nextDeckIndex', () => {
  test('a swipe up or left past a fifth of the card moves to the next reflection', () => {
    expect(nextDeckIndex(0, -60, 0, 240, 3)).toBe(1);
  });
  test('a swipe down or right goes back', () => {
    expect(nextDeckIndex(2, 60, 0, 240, 3)).toBe(1);
  });
  test('a short, slow drag springs back', () => {
    expect(nextDeckIndex(1, -30, 100, 240, 3)).toBe(1);
  });
  test('a short, quick flick counts', () => {
    expect(nextDeckIndex(1, -30, -900, 240, 3)).toBe(2);
  });
  test('a flick against the drag direction does not', () => {
    expect(nextDeckIndex(1, -30, 900, 240, 3)).toBe(1);
  });
  test('stays within the first and last reflection', () => {
    expect(nextDeckIndex(2, -200, -2000, 240, 3)).toBe(2);
    expect(nextDeckIndex(0, 200, 2000, 240, 3)).toBe(0);
  });
});
