// The native drawing views for the thinking orb and the voice-call edge light
// (modules/memento-effects). They replace react-native-skia, which the app
// shipped (about 11 MB on Android) for these two effects alone.
import type { ComponentType, Ref } from 'react';
import type { ViewProps } from 'react-native';
import { requireNativeView } from 'expo';

export type NativeOrbHandle = {
  /** One frame: see `encodeOrbFrame` in effect-frames.ts. */
  setFrame(frame: number[]): Promise<void>;
};

export const NativeOrbView: ComponentType<ViewProps & { ref?: Ref<NativeOrbHandle> }> = requireNativeView('MementoOrb');

export type NativeVoiceBeamProps = ViewProps & {
  dark: boolean;
  cornerRadius: number;
  /** Sweep gradient stops as flat r, g, b, a floats (0–1), evenly spaced round the circle. */
  sweepColors: number[];
  /** One r, g, b float triple (0–1) per lobe. */
  lobeColors: number[];
  presence?: number;
  speak?: number;
  flow?: number;
};

export const NativeVoiceBeamView: ComponentType<NativeVoiceBeamProps> = requireNativeView('MementoVoiceBeam');
