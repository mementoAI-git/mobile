import type { EditorBridge } from '@10play/tentap-editor';

export interface NativeStoryToolbarProps {
  /** Tiptap bridge; formatting buttons are dimmed until it is ready. */
  editor?: EditorBridge | null;
  onGallery?: () => void;
  onCamera?: () => void;
  onAudio?: () => void;
  onFile?: () => void;
  isRecording?: boolean;
  audioDisabled?: boolean;
}

/** iOS toolbar buttons are 44pt; the glass capsule adds 6pt around them (56pt bar). */
export const NATIVE_STORY_TOOL_SIZE = 44;
export const NATIVE_STORY_TOOLBAR_INSET = 6;
export const NATIVE_STORY_TOOLBAR_HEIGHT = NATIVE_STORY_TOOL_SIZE + NATIVE_STORY_TOOLBAR_INSET * 2;
