import type { NativeStoryToolbarProps } from './NativeStoryToolbar.types';

/** The SwiftUI toolbar lives in NativeStoryToolbar.ios.tsx; other platforms keep the RN bar. */
export function NativeStoryToolbar(_props: NativeStoryToolbarProps) {
  return null;
}

export const HAS_NATIVE_STORY_TOOLBAR = false;
