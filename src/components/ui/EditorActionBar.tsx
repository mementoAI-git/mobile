import { useResolvedAppearance, useThemeColors, useThemeStyles } from '@/hooks/use-theme-colors';
import { BlurView } from 'expo-blur';
/**
 * EditorActionBar — the story editor's bottom toolbar.
 *
 *   [ ⊕ upload ]  [ mic · B · I · U · S · Lists · Quote … ] ← scrollable
 *
 *   • The ⊕ button expands a mini upload-menu above the bar (Gallery, Camera, Mic, File).
 *   • All text-formatting tools are the primary content of the bar.
 *   • The separate FormattingToolbar row in editor.tsx is no longer rendered —
 *     everything is merged into this single bar.
 */

import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  Platform,
  Keyboard,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TouchableOpacity } from '@/components/ui/Touchable';
import Plus from 'lucide-react-native/icons/plus';
import Bold from 'lucide-react-native/icons/bold';
import Italic from 'lucide-react-native/icons/italic';
import UnderlineIcon from 'lucide-react-native/icons/underline';
import Strikethrough from 'lucide-react-native/icons/strikethrough';
import List from 'lucide-react-native/icons/list';
import ListOrdered from 'lucide-react-native/icons/list-ordered';
import Quote from 'lucide-react-native/icons/quote';
import * as Haptics from '@/lib/haptics';
import type { ThemeColors } from '@/constants/tokens';
import { TYPE } from '@/constants/typography';
import { iconSize, radius } from '@/constants/responsive';
import { MediaPickerMenu } from './MediaPickerMenu';
import { HAS_NATIVE_MEDIA_MENU, NativeMediaMenu } from './NativeMediaMenu';
import { RecordingIconButton } from './RecordingIconButton';
import { HAS_NATIVE_STORY_TOOLBAR, NativeStoryToolbar } from './NativeStoryToolbar';
import type { EditorBridge } from '@10play/tentap-editor';
import { useBridgeState } from '@10play/tentap-editor';

// ─── Constants ────────────────────────────────────────────────────────────────

/** Space under the bar when the screen's SafeAreaView already clears the home indicator. */
const BAR_BOTTOM_PADDING = 4;
/**
 * The editor's SafeAreaView leaves the bottom edge to this bar. The story bar floats like
 * iOS 26 bars: with the keyboard down its bottom edge sits 20pt above the screen edge
 * (level with the app's tab bar, inside the home-indicator inset); with the keyboard up
 * it sits 8pt above the keyboard.
 */
const STORY_BAR_SCREEN_GAP = 20;
const STORY_BAR_KEYBOARD_GAP = 8;

function useKeyboardOpen() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const show = Keyboard.addListener(showEvent, () => setOpen(true));
    const hide = Keyboard.addListener(hideEvent, () => setOpen(false));
    return () => { show.remove(); hide.remove(); };
  }, []);
  return open;
}
/** Story toolbar buttons; hitSlop keeps their tap area at 44pt. */
const BAR_BUTTON = 36;

// ─── Types ────────────────────────────────────────────────────────────────────

interface EditorActionBarProps {
  onPhoto?: () => void;
  onCamera?: () => void;
  onAudio?: () => void;
  onFile?: () => void;
  isRecording?: boolean;
  audioDisabled?: boolean;
  /** Tiptap bridge — required for the formatting buttons */
  editor?: EditorBridge | null;
  /**
   * The screen leaves the bottom safe area to this bar (app/editor.tsx), so the bar sits
   * at the iOS floating-bar position. Off: the screen's SafeAreaView already clears the
   * home indicator and the bar keeps a small bottom padding.
   */
  placesOwnBottom?: boolean;
}

// ─── Small formatting button ──────────────────────────────────────────────────

function FmtBtn({
  active,
  onPress,
  label,
  children,
}: {
  active?: boolean;
  label: string;
  onPress: () => void;
  children: React.ReactNode;
}) {
  const fmtStyles = useThemeStyles(createFmtStyles);
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: Boolean(active) }}
      onPressIn={() => { Haptics.selectionAsync(); onPress(); }}
      activeOpacity={0.7}
      hitSlop={4}
      style={[fmtStyles.btn, active && fmtStyles.btnActive]}
    >
      {children}
    </TouchableOpacity>
  );
}

const createFmtStyles = (COLORS: ThemeColors) => StyleSheet.create({
  btn: {
    width: BAR_BUTTON,
    height: BAR_BUTTON,
    borderRadius: BAR_BUTTON / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnActive: {
    backgroundColor: COLORS.fillWeak,
  },
});

// ─── Story-mode toolbar ───────────────────────────────────────────────────────

// Inner component that always has a real bridge — avoids conditional hook call
function StoryFormattingTools({ editor }: { editor: EditorBridge }) {
  const COLORS = useThemeColors();
  const s = useBridgeState(editor);
  const activeColor = COLORS.textStrong;
  const inactiveColor = COLORS.textBase;
  const sz = iconSize(20);
  return (
    <>
      <FmtBtn label="Bold" active={s.isBoldActive} onPress={() => editor.toggleBold()}>
        <Bold size={sz} color={s.isBoldActive ? activeColor : inactiveColor} strokeWidth={s.isBoldActive ? 2.5 : 2} />
      </FmtBtn>
      <FmtBtn label="Italic" active={s.isItalicActive} onPress={() => editor.toggleItalic()}>
        <Italic size={sz} color={s.isItalicActive ? activeColor : inactiveColor} strokeWidth={2} />
      </FmtBtn>
      <FmtBtn label="Underline" active={s.isUnderlineActive} onPress={() => editor.toggleUnderline()}>
        <UnderlineIcon size={sz} color={s.isUnderlineActive ? activeColor : inactiveColor} strokeWidth={2} />
      </FmtBtn>
      <FmtBtn label="Strikethrough" active={s.isStrikeActive} onPress={() => editor.toggleStrike()}>
        <Strikethrough size={sz} color={s.isStrikeActive ? activeColor : inactiveColor} strokeWidth={2} />
      </FmtBtn>
      <FmtBtn label="Bulleted list" active={s.isBulletListActive} onPress={() => editor.toggleBulletList()}>
        <List size={sz} color={s.isBulletListActive ? activeColor : inactiveColor} strokeWidth={2} />
      </FmtBtn>
      <FmtBtn label="Numbered list" active={s.isOrderedListActive} onPress={() => editor.toggleOrderedList()}>
        <ListOrdered size={sz} color={s.isOrderedListActive ? activeColor : inactiveColor} strokeWidth={2} />
      </FmtBtn>
      <FmtBtn label="Quote" active={s.isBlockquoteActive} onPress={() => editor.toggleBlockquote()}>
        <Quote size={sz} color={s.isBlockquoteActive ? activeColor : inactiveColor} strokeWidth={2} />
      </FmtBtn>
    </>
  );
}

/** Pure formatting row — receives upload state from parent so it stays outside ScrollView */
function StoryToolbar({
  editor,
  uploadOpen,
  onToggleUpload,
  onAudio,
  audioDisabled,
  isRecording,
  nativeMenu,
}: {
  editor?: EditorBridge | null;
  uploadOpen: boolean;
  onToggleUpload: () => void;
  /** iOS system menu that replaces the upload toggle and the tile popup. */
  nativeMenu?: React.ReactNode;
  onAudio?: () => void;
  isRecording?: boolean;
  audioDisabled?: boolean;
}) {
  const COLORS = useThemeColors();
  const fmtStyles = useThemeStyles(createFmtStyles);
  const styles = useThemeStyles(createStyles);
  const dark = useResolvedAppearance() === 'dark';
  return (
    <View style={styles.storyRow}>
      {/* Theme-adaptive glass: a blur (iOS) under the weak fill, clipped to the pill. */}
      <View pointerEvents="none" style={styles.storyGlass}>
        {Platform.OS === 'ios' && <BlurView tint={dark ? 'dark' : 'light'} intensity={60} style={StyleSheet.absoluteFill} />}
        <View style={[StyleSheet.absoluteFill, { backgroundColor: COLORS.fillWeak }]} />
      </View>
      <View style={styles.captureTools}>
      {/* ⊕ Upload toggle: the iOS system menu, or a toggle for the tile popup elsewhere */}
      {nativeMenu ?? (
      <TouchableOpacity
        onPress={onToggleUpload}
        activeOpacity={0.75}
        hitSlop={6}
        accessibilityLabel="Add attachment"
        style={[styles.uploadBtn, styles.addButton]}
      >
        <Plus
          size={iconSize(20)}
          color={COLORS.activeText}
          strokeWidth={2}
        />
      </TouchableOpacity>
      )}

      <RecordingIconButton
        hitSlop={6}
        disabled={audioDisabled}
        neutral
        onPress={onAudio}
        active={isRecording}
        style={styles.uploadBtn}
      />
      </View>

      {/* Divider */}
      <View style={styles.vertDivider} />

      {/* Formatting icons — scrollable, takes remaining space */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.fmtScroll}
        keyboardShouldPersistTaps="always"
        style={{ flex: 1 }}
      >
        {editor ? (
          <StoryFormattingTools editor={editor} />
        ) : (
          [Bold, Italic, UnderlineIcon, Strikethrough, List, ListOrdered, Quote].map((Icon, i) => (
            <View key={i} style={[fmtStyles.btn, { opacity: 0.3 }]}>
              <Icon size={iconSize(20)} color={COLORS.textMuted} strokeWidth={2} />
            </View>
          ))
        )}
      </ScrollView>

    </View>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export function EditorActionBar({
  onPhoto,
  onCamera,
  onAudio,
  onFile,
  audioDisabled,
  isRecording = false,
  editor,
  placesOwnBottom = false,
}: EditorActionBarProps) {
  const styles = useThemeStyles(createStyles);
  const insets = useSafeAreaInsets();
  const keyboardOpen = useKeyboardOpen();
  const storyBarBottom = !placesOwnBottom
    ? BAR_BOTTOM_PADDING
    : keyboardOpen
      ? STORY_BAR_KEYBOARD_GAP
      : insets.bottom > 0 ? STORY_BAR_SCREEN_GAP : 12;

  // The upload menu is rendered in a plain View ABOVE the ScrollView so it isn't
  // clipped by the ScrollView's overflow. The ScrollView itself provides the
  // keyboard-anchor (keyboardShouldPersistTaps="always") needed for the WebView.
  const [uploadOpen, setUploadOpen] = useState(false);

  const toggleUpload = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setUploadOpen(o => !o);
  }, []);

  const callAndClose = useCallback((fn?: () => void) => {
    setUploadOpen(false);
    fn?.();
  }, []);

  if (HAS_NATIVE_STORY_TOOLBAR) {
    return (
      // SwiftUI buttons never take focus, so taps keep the editor's keyboard up.
      <View style={{ flexShrink: 0, paddingHorizontal: 16, paddingTop: 8, marginBottom: storyBarBottom }}>
        <NativeStoryToolbar
          editor={editor}
          onGallery={onPhoto}
          onCamera={onCamera}
          onAudio={onAudio}
          onFile={onFile}
          isRecording={isRecording}
          audioDisabled={audioDisabled}
        />
      </View>
    );
  }

  return (
      <View style={{ flexShrink: 0, flexGrow: 0 }}>
        {/* Shared media picker menu — handles backdrop + tiles (non-iOS) */}
        <MediaPickerMenu
          visible={uploadOpen && !HAS_NATIVE_MEDIA_MENU}
          onClose={() => setUploadOpen(false)}
          onGallery={() => callAndClose(onPhoto)}
          onCamera={() => callAndClose(onCamera)}
          onVoice={() => callAndClose(onAudio)}
          onFile={() => callAndClose(onFile)}
          isRecording={isRecording}
          menuLeft={12}
        />

        {/* Keyboard anchor + toolbar row */}
        <ScrollView
          scrollEnabled={false}
          keyboardShouldPersistTaps="always"
          style={[styles.storyBar, { marginBottom: storyBarBottom }]}
        >
          <StoryToolbar
            editor={editor}
            uploadOpen={uploadOpen}
            onAudio={onAudio}
            audioDisabled={audioDisabled}
            isRecording={isRecording}
            onToggleUpload={toggleUpload}
            nativeMenu={HAS_NATIVE_MEDIA_MENU ? (
              <NativeMediaMenu
                size={BAR_BUTTON}
                onGallery={onPhoto}
                onCamera={onCamera}
                onVoice={onAudio}
                onFile={onFile}
                isRecording={isRecording}
              />
            ) : undefined}
          />
        </ScrollView>
      </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const createStyles = (COLORS: ThemeColors) => StyleSheet.create({
  // ── Story toolbar ───────────────────────────────────────────────────────────
  // Floating pill, like the tab bar.
  storyBar: {
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  storyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    padding: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.strokeWeak,
  },
  storyGlass: {
    ...StyleSheet.absoluteFill,
    borderRadius: 999,
    overflow: 'hidden',
  },
  captureTools: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  uploadBtn: {
    width: BAR_BUTTON,
    height: BAR_BUTTON,
    borderRadius: BAR_BUTTON / 2,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  addButton: {
    backgroundColor: COLORS.activeFill,
  },
  vertDivider: {
    width: 1,
    height: 20,
    backgroundColor: COLORS.strokeWeaker,
    flexShrink: 0,
  },
  fmtScroll: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingRight: 8,
  },
  fmtDivider: {
    width: 1,
    height: 18,
    backgroundColor: COLORS.strokeWeaker,
    marginHorizontal: 4,
  },

  // Upload mini-menu
  uploadMenu: {
    position: 'absolute',
    bottom: '100%',
    left: 0,
    flexDirection: 'row',
    backgroundColor: COLORS.popover,
    borderRadius: radius(16),
    borderWidth: 1,
    borderColor: COLORS.strokeWeaker,
    paddingHorizontal: 8,
    paddingVertical: 10,
    gap: 4,
    marginBottom: 8,
    shadowColor: COLORS.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 6,
    zIndex: 200,
  },
  uploadItem: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius(12),
    backgroundColor: COLORS.fillWeak,
    minWidth: 64,
  },
  uploadLabel: {
    ...TYPE.metadata,
    color: COLORS.textStrong,
  },
});
