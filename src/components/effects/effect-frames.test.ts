import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { MODE_FRAMES, resolvePreset } from 'thinking-orbs/engine';
import { VOICE_GLOW_PALETTE } from '@/constants/tokens';
import { BEAM_LOBES, beamColors, encodeOrbFrame, rgbFloats } from './effect-frames';

describe('encodeOrbFrame', () => {
  test('packs every dot of an engine frame with greys quantised like the web painter', () => {
    const { mode, opts } = resolvePreset('listening', 64);
    const frame = MODE_FRAMES[mode](64, 1.25, opts);
    for (const dark of [false, true]) {
      const out = encodeOrbFrame(frame, 3, dark);
      expect(out.slice(0, 3)).toEqual([3, frame.lines.length, frame.dots.length]);
      expect(out.length).toBe(3 + frame.lines.length * 7 + frame.dots.length * 5);
      const first = frame.dots[0];
      const at = 3 + frame.lines.length * 7;
      const w = Math.min(1, Math.max(0, first.white));
      expect(out.slice(at, at + 5)).toEqual([
        first.x, first.y, first.r, Math.round((dark ? 1 - w : w) * 255) / 255, first.a ?? 1,
      ]);
    }
  });

  test('packs lines before dots', () => {
    const out = encodeOrbFrame({
      lines: [{ x1: 1, y1: 2, x2: 3, y2: 4, w: 0.5, white: 1, a: 0.5 }],
      dots: [{ x: 5, y: 6, r: 1, white: 0 }],
    }, 1, false);
    expect(out).toEqual([1, 1, 1, 1, 2, 3, 4, 0.5, 1, 0.5, 5, 6, 1, 0, 1]);
  });
});

describe('beamColors', () => {
  test('keeps the palette stops, alternating bright and dim, and closes the loop', () => {
    for (const dark of [false, true]) {
      const palette = VOICE_GLOW_PALETTE[dark ? 'dark' : 'light'];
      const { sweepColors, lobeColors } = beamColors(dark);
      const stops = sweepColors.length / 4;
      const perSegment = (stops - 1) / palette.length;
      expect(Number.isInteger(perSegment)).toBe(true);
      palette.forEach((color, index) => {
        const at = index * perSegment * 4;
        expect(sweepColors.slice(at, at + 4)).toEqual([...rgbFloats(color), index % 2 === 0 ? 1 : 0.35]);
      });
      expect(sweepColors.slice(-4)).toEqual(sweepColors.slice(0, 4));
      expect(lobeColors.length).toBe(BEAM_LOBES * 3);
    }
  });

  test('mixes neighbouring stops before alpha, the way Skia did', () => {
    const { sweepColors } = beamColors(true);
    const stops = sweepColors.length / 4;
    const perSegment = (stops - 1) / VOICE_GLOW_PALETTE.dark.length;
    const half = (perSegment / 2) * 4;
    const [a, b] = [rgbFloats(VOICE_GLOW_PALETTE.dark[0]), rgbFloats(VOICE_GLOW_PALETTE.dark[1])];
    const mid = sweepColors.slice(half, half + 4);
    [0, 1, 2].forEach((k) => expect(mid[k]).toBeCloseTo((a[k] + b[k]) / 2, 6));
    expect(mid[3]).toBeCloseTo((1 + 0.35) / 2, 6);
  });
});

test('the orb and the voice beam draw natively, so the app ships without Skia', () => {
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
  expect(pkg.dependencies['@shopify/react-native-skia']).toBeUndefined();
  const config = JSON.parse(readFileSync('modules/memento-effects/expo-module.config.json', 'utf8'));
  expect(config.apple.modules).toEqual(['MementoOrbModule', 'MementoVoiceBeamModule']);
  expect(config.android.modules).toEqual([
    'io.mymemento.effects.MementoOrbModule',
    'io.mymemento.effects.MementoVoiceBeamModule',
  ]);
});
