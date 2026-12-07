// Pure helpers that turn the effects' inputs into what the native views draw
// (modules/memento-effects). Kept free of native imports so tests can run them.
import { VOICE_GLOW_PALETTE } from '@/constants/tokens';

/** Lobes of the swell that rises from the base while Memento speaks. */
export const BEAM_LOBES = 5;

type OrbLine = { x1: number; y1: number; x2: number; y2: number; w: number; white: number; a?: number };
type OrbDot = { x: number; y: number; r: number; white: number; a?: number };

/**
 * Packs a thinking-orbs frame for the native view:
 * [zoom, lineCount, dotCount, ...lines as (x1, y1, x2, y2, width, grey, alpha), ...dots as (x, y, r, grey, alpha)].
 * Greys are quantised to 8 bits exactly as the web canvas painter does, so every platform lands
 * on identical greys.
 */
export function encodeOrbFrame(frame: { lines: OrbLine[]; dots: OrbDot[] }, zoom: number, dark: boolean): number[] {
  const out = new Array<number>(3 + frame.lines.length * 7 + frame.dots.length * 5);
  out[0] = zoom;
  out[1] = frame.lines.length;
  out[2] = frame.dots.length;
  let i = 3;
  for (const l of frame.lines) {
    out[i++] = l.x1;
    out[i++] = l.y1;
    out[i++] = l.x2;
    out[i++] = l.y2;
    out[i++] = l.w;
    out[i++] = grey(l.white, dark);
    out[i++] = l.a ?? 1;
  }
  for (const d of frame.dots) {
    out[i++] = d.x;
    out[i++] = d.y;
    out[i++] = d.r;
    out[i++] = grey(d.white, dark);
    out[i++] = d.a ?? 1;
  }
  return out;
}

function grey(white: number, dark: boolean) {
  const w = Math.min(1, Math.max(0, white));
  return Math.round((dark ? 1 - w : w) * 255) / 255;
}

/** 'rgb(255,110,60)' → [1, 0.43, 0.24]. */
export function rgbFloats(color: string): [number, number, number] {
  const [r, g, b] = color.replace(/[^\d,.]/g, '').split(',').map(Number);
  return [r / 255, g / 255, b / 255];
}

/**
 * Sub-stops per gradient segment. Skia mixes neighbouring stops before applying their alpha;
 * Android (and Core Graphics) mix them with alpha already applied, which pulls a dim stop
 * towards its bright neighbour's hue. Filling in the in-between colours here, Skia's way,
 * leaves the platform almost nothing to mix, so every platform draws the original colours.
 */
const SWEEP_SUBSTOPS = 16;

/**
 * Bright and dim stops alternate, so patches of light travel along the border. The last stop
 * repeats the first exactly, so the loop has no seam. Each lobe takes every other palette colour.
 */
export function beamColors(dark: boolean) {
  const palette = VOICE_GLOW_PALETTE[dark ? 'dark' : 'light'];
  const stops = palette.map((color, index) => [...rgbFloats(color), index % 2 === 0 ? 1 : 0.35]);
  const ring = [...stops, stops[0]];
  const sweepColors: number[] = [];
  for (let i = 0; i < ring.length - 1; i++) {
    for (let s = 0; s < SWEEP_SUBSTOPS; s++) {
      const f = s / SWEEP_SUBSTOPS;
      sweepColors.push(...ring[i].map((v, k) => v + (ring[i + 1][k] - v) * f));
    }
  }
  sweepColors.push(...ring[ring.length - 1]);
  const lobeColors = Array.from({ length: BEAM_LOBES }, (_, index) => rgbFloats(palette[(index * 2) % palette.length])).flat();
  return { sweepColors, lobeColors };
}
