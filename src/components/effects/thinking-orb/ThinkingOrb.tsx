// The React Native ThinkingOrb.
//
// Geometry comes from `thinking-orbs/engine` — the SAME compiled code the
// web component runs, not a re-implementation — so parity is structural
// rather than something to be maintained by hand. All this file does is
// hand a frame's dot list to the native orb view (modules/memento-effects),
// which draws the circles with the platform canvas.
//
// Threading: the frame is built on the JS thread (0.12 ms for the heaviest
// mode on desktop V8, a few times that under Hermes on a mid-range phone)
// and sent to the native view, which draws it on the UI thread. The view
// only redraws when a frame arrives; no React render happens per frame.

import { useCallback, useEffect, useMemo, useRef } from 'react';
import { View } from 'react-native';
import { MODE_FRAMES, resolvePreset } from 'thinking-orbs/engine';
import { encodeOrbFrame } from '../effect-frames';
import { NativeOrbView, type NativeOrbHandle } from '../native-effects';
import { nowSeconds, useAppActive, useReducedMotion, useResolvedDark } from './theme';
import type { ThinkingOrbProps } from './types';

const LABELS: Record<string, string> = {
  working: 'Working…',
  searching: 'Searching…',
  solving: 'Solving…',
  listening: 'Listening…',
  connecting: 'Connecting…',
  weaving: 'Weaving…',
  composing: 'Composing…',
  breathing: 'Thinking…',
  shaping: 'Shaping…'
};

/** The static frame reduced-motion users see — same instant as the web. */
const REDUCED_MOTION_T = 0.6;

export function ThinkingOrb({
  state = 'working',
  size = 64,
  theme = 'auto',
  speed = 1,
  paused = false,
  displaySize,
  accessibilityLabel,
  style
}: ThinkingOrbProps) {
  const dark = useResolvedDark(theme);
  const reduced = useReducedMotion();
  const appActive = useAppActive();

  const orb = useRef<NativeOrbHandle>(null);
  // The last frame sent. A frame sent before the native view is registered (the first one,
  // on iOS) is dropped, so the view asks for it again once it has laid out.
  const lastFrame = useRef<number[] | null>(null);
  const resend = useCallback(() => {
    if (lastFrame.current) void orb.current?.setFrame(lastFrame.current).catch(() => {});
  }, []);

  const { mode, speed: baseSpeed, opts } = useMemo(() => resolvePreset(state, size), [state, size]);
  const effSpeed = baseSpeed * speed;
  const box = displaySize ?? size;
  const zoom = box / size;

  useEffect(() => {
    const build = MODE_FRAMES[mode];
    const record = (t: number) => {
      const frame = encodeOrbFrame(build(size, t, opts), zoom, dark);
      lastFrame.current = frame;
      void orb.current?.setFrame(frame).catch(() => {});
    };

    if (reduced) {
      record(REDUCED_MOTION_T);
      return;
    }

    // draw once even when paused or backgrounded, so the orb is never blank
    record(nowSeconds() * effSpeed);
    if (paused || !appActive) return;

    let raf = 0;
    let running = true;
    const loop = () => {
      record(nowSeconds() * effSpeed);
      if (running) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      running = false;
      cancelAnimationFrame(raf);
    };
  }, [mode, opts, size, zoom, dark, effSpeed, paused, reduced, appActive]);

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel ?? LABELS[state]}
      style={[{ width: box, height: box }, style]}
    >
      <NativeOrbView ref={orb} onLayout={resend} style={{ width: box, height: box }} />
    </View>
  );
}
