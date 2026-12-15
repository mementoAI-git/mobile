import { useThemeColors, useThemeStyles } from '@/hooks/use-theme-colors';
/**
 * StoryRichEditor — Tiptap-powered WYSIWYG body editor for story mode.
 *
 * FormattingToolbar is exported separately so it can be rendered
 * in editor.tsx between the attachment strip and EditorActionBar.
 */

import React, { forwardRef, useImperativeHandle, useRef } from 'react';
import { View, ScrollView, StyleSheet, Keyboard } from 'react-native';
import type { WebViewMessageEvent } from 'react-native-webview';
import { TouchableOpacity } from '@/components/ui/Touchable';
import {
  RichText,
  useEditorBridge,
  useBridgeState,
  TenTapStartKit,
  BridgeExtension,
  CoreEditorActionType,
  type EditorBridge,
} from '@10play/tentap-editor';
import * as Haptics from '@/lib/haptics';
import Bold from 'lucide-react-native/icons/bold';
import Italic from 'lucide-react-native/icons/italic';
import UnderlineIcon from 'lucide-react-native/icons/underline';
import Strikethrough from 'lucide-react-native/icons/strikethrough';
import Heading1 from 'lucide-react-native/icons/heading-1';
import Heading2 from 'lucide-react-native/icons/heading-2';
import List from 'lucide-react-native/icons/list';
import ListOrdered from 'lucide-react-native/icons/list-ordered';
import Quote from 'lucide-react-native/icons/quote';
import type { ThemeColors } from '@/constants/tokens';
import { BEGIN_DICTATION_BOOKMARK, insertDictationScript } from '@/features/editor/dictation-insertion';
import { STORY_BODY_MIN_HEIGHT, buildEditorThemeCSS } from '@/features/editor/editor-theme';
import { SWIPE_DISMISS_MESSAGE, SWIPE_DISMISS_SCRIPT } from '@/features/editor/swipe-dismiss';
// Typography metrics are resolved centrally by buildEditorThemeCSS.
import { minTouchTarget, radius, iconSize } from '@/constants/responsive';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface StoryRichEditorRef {
  getHTML: () => Promise<string>;
  beginDictation: () => void;
  insertDictation: (text: string) => Promise<string>;
  focus: () => void;
  setContent: (html: string) => void;
  /** Expose the editor bridge so the parent can render FormattingToolbar */
  getEditorBridge: () => EditorBridge;
}

interface Props {
  initialContent?: string;
  onChange?: (html: string) => void;
  onBridgeReady?: (bridge: EditorBridge) => void;
  /** Set false to disable internal scroll so an outer ScrollView can scroll everything */
  scrollEnabled?: boolean;
  /** Paint no page colour, so a backdrop behind the editor shows through. */
  transparent?: boolean;
  /** Ruled notebook paper (margin line and rules); the story editor turns it on. */
  ruled?: boolean;
  /**
   * Size the WebView to its text instead of scrolling inside it, so an outer native
   * ScrollView scrolls the whole page (title, body and the native rules) together.
   * The page is transparent and `onCaret` reports where the caret is, so the outer
   * ScrollView can keep it in view while typing.
   */
  autoHeight?: boolean;
  /** autoHeight: the caret's top and bottom, in points from the top of the WebView. */
  onCaret?: (caret: { top: number; bottom: number }) => void;
}

const CARET_MESSAGE = 'memento-caret';
/** Reports the caret's position while the body is being edited (one message per frame at most). */
const CARET_SCRIPT = `
(function () {
  if (window.__mementoCaret) return;
  window.__mementoCaret = true;
  var frame = 0;
  function send() {
    frame = 0;
    var active = document.activeElement;
    if (!active || !active.isContentEditable) return;
    var selection = window.getSelection();
    if (!selection || !selection.rangeCount) return;
    var range = selection.getRangeAt(0).cloneRange();
    range.collapse(false);
    var rect = range.getClientRects()[0];
    if (!rect || (rect.top === 0 && rect.bottom === 0)) {
      var node = selection.focusNode;
      var element = node && (node.nodeType === 1 ? node : node.parentElement);
      if (!element) return;
      rect = element.getBoundingClientRect();
    }
    window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'memento-caret', top: rect.top + window.scrollY, bottom: rect.bottom + window.scrollY }));
  }
  function queue() { if (!frame) frame = requestAnimationFrame(send); }
  document.addEventListener('selectionchange', queue);
  document.addEventListener('input', queue);
  document.addEventListener('focusin', queue);
})();
true;
`;

// ─── Toolbar button ────────────────────────────────────────────────────────────

function IconBtn({
  active,
  onPress,
  children,
}: {
  active?: boolean;
  onPress: () => void;
  children: React.ReactNode;
}) {
  const styles = useThemeStyles(createStyles);
  return (
    <TouchableOpacity
      // On release, because a touch that starts a swipe along the toolbar must not format.
      onPress={() => { Haptics.selectionAsync(); onPress(); }}
      activeOpacity={0.7}
      hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
      style={[styles.toolBtn, active && styles.toolBtnActive]}
    >
      {children}
    </TouchableOpacity>
  );
}

// ─── Formatting toolbar (exported — rendered by editor.tsx above EditorActionBar) ─

export function FormattingToolbar({ editor }: { editor: EditorBridge }) {
  const COLORS = useThemeColors();
  const styles = useThemeStyles(createStyles);
  const s = useBridgeState(editor);
  const activeColor = COLORS.brand;
  const inactiveColor = COLORS.textBase;
  const sz = iconSize(18);

  return (
    <View style={styles.toolbar}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.toolbarContent}
        keyboardShouldPersistTaps="always"
      >
        <IconBtn active={s.headingLevel === 1} onPress={() => editor.toggleHeading(1)}>
          <Heading1 size={sz} color={s.headingLevel === 1 ? activeColor : inactiveColor} strokeWidth={2} />
        </IconBtn>
        <IconBtn active={s.headingLevel === 2} onPress={() => editor.toggleHeading(2)}>
          <Heading2 size={sz} color={s.headingLevel === 2 ? activeColor : inactiveColor} strokeWidth={2} />
        </IconBtn>

        <View style={styles.divider} />

        <IconBtn active={s.isBoldActive} onPress={() => editor.toggleBold()}>
          <Bold size={sz} color={s.isBoldActive ? activeColor : inactiveColor} strokeWidth={s.isBoldActive ? 2.5 : 2} />
        </IconBtn>
        <IconBtn active={s.isItalicActive} onPress={() => editor.toggleItalic()}>
          <Italic size={sz} color={s.isItalicActive ? activeColor : inactiveColor} strokeWidth={2} />
        </IconBtn>
        <IconBtn active={s.isUnderlineActive} onPress={() => editor.toggleUnderline()}>
          <UnderlineIcon size={sz} color={s.isUnderlineActive ? activeColor : inactiveColor} strokeWidth={2} />
        </IconBtn>
        <IconBtn active={s.isStrikeActive} onPress={() => editor.toggleStrike()}>
          <Strikethrough size={sz} color={s.isStrikeActive ? activeColor : inactiveColor} strokeWidth={2} />
        </IconBtn>

        <View style={styles.divider} />

        <IconBtn active={s.isBulletListActive} onPress={() => editor.toggleBulletList()}>
          <List size={sz} color={s.isBulletListActive ? activeColor : inactiveColor} strokeWidth={2} />
        </IconBtn>
        <IconBtn active={s.isOrderedListActive} onPress={() => editor.toggleOrderedList()}>
          <ListOrdered size={sz} color={s.isOrderedListActive ? activeColor : inactiveColor} strokeWidth={2} />
        </IconBtn>

        <View style={styles.divider} />

        <IconBtn active={s.isBlockquoteActive} onPress={() => editor.toggleBlockquote()}>
          <Quote size={sz} color={s.isBlockquoteActive ? activeColor : inactiveColor} strokeWidth={2} />
        </IconBtn>
      </ScrollView>
    </View>
  );
}

// ─── Main component ────────────────────────────────────────────────────────────

export const StoryRichEditor = forwardRef<StoryRichEditorRef, Props>(
  function StoryRichEditor({ initialContent = '', onChange, onBridgeReady, scrollEnabled = true, transparent = false, ruled = false, autoHeight = false, onCaret }, ref) {
    const styles = useThemeStyles(createStyles);
    const onCaretRef = useRef(onCaret);
    onCaretRef.current = onCaret;
    // Auto-height draws no page of its own: the native page behind it does.
    const seeThrough = transparent || autoHeight;
    const insertionSequence = useRef(0);
    const pendingInsertions = useRef(new Map<string, { resolve: (html: string) => void; reject: (error: Error) => void; timer: ReturnType<typeof setTimeout> }>());
    const [editorReady, setEditorReady] = React.useState(false);
    const handleEditorMessage = React.useCallback((event: WebViewMessageEvent) => {
      let message: { type?: string; requestId?: string; html?: string; error?: string; top?: number; bottom?: number };
      try { message = JSON.parse(event.nativeEvent.data); } catch { return; }
      if (message.type === CoreEditorActionType.EditorReady) { setEditorReady(true); return; }
      if (message.type === CARET_MESSAGE) {
        if (typeof message.top === 'number' && typeof message.bottom === 'number') onCaretRef.current?.({ top: message.top, bottom: message.bottom });
        return;
      }
      // Swipe down in the body: also close the title's native keyboard.
      if (message.type === SWIPE_DISMISS_MESSAGE) { Keyboard.dismiss(); return; }
      if (message.type !== 'memento-dictation-result' || !message.requestId) return;
      const pending = pendingInsertions.current.get(message.requestId);
      if (!pending) return;
      clearTimeout(pending.timer);
      pendingInsertions.current.delete(message.requestId);
      if (typeof message.html === 'string') pending.resolve(message.html);
      else pending.reject(new Error(message.error || 'Could not insert the transcript. Your recording is saved for retry.'));
    }, []);
    React.useEffect(() => {
      const pending = pendingInsertions.current;
      return () => {
        pending.forEach(request => { clearTimeout(request.timer); request.reject(new Error('The editor closed. Your recording is saved for retry.')); });
        pending.clear();
      };
    }, []);
    const onChangeRef = useRef(onChange);
    onChangeRef.current = onChange;

    const colors = useThemeColors();
    const themeCSS = React.useMemo(() => buildEditorThemeCSS(colors, { transparent: seeThrough, ruled, autoHeight }), [colors, seeThrough, ruled, autoHeight]);
    const [mementoTheme] = React.useState(() => new BridgeExtension({ extendCSS: themeCSS }));

    const pageColor = seeThrough ? 'transparent' : colors.background;
    const editorTheme = React.useMemo(() => ({
      webview: { backgroundColor: pageColor },
      // Auto-height starts at 0 until the page reports its height: never let the story
      // collapse to nothing, or there is nowhere to tap and focus can't land.
      webviewContainer: { backgroundColor: pageColor, ...(autoHeight ? { minHeight: STORY_BODY_MIN_HEIGHT } : {}) },
    }), [autoHeight, pageColor]);
    const editor = useEditorBridge({
      theme: editorTheme,
      autofocus: false,
      dynamicHeight: autoHeight,
      initialContent,
      bridgeExtensions: [...TenTapStartKit, mementoTheme],
      onChange: () => {
        editor.getHTML().then(html => {
          onChangeRef.current?.(html);
        });
      },
    });

    // Ready once the page says the editor exists. tentap's isReady only turns on after the
    // first state update (an edit or a selection), which on Android doesn't come until the
    // person types, so a focus held for it (Return in the title) never happened.
    const { isReady: bridgeStateReady } = useBridgeState(editor);
    const isReady = editorReady || Boolean(bridgeStateReady);
    const editorRef = useRef(editor);
    editorRef.current = editor;
    // A focus asked for before the page has loaded (Return in the title, a tap right after
    // opening) would be dropped: hold it until the editor is ready.
    const pendingFocus = useRef(false);
    const isReadyRef = useRef(isReady);
    isReadyRef.current = isReady;
    React.useEffect(() => {
      if (!isReady || !pendingFocus.current) return;
      pendingFocus.current = false;
      editorRef.current.focus('end');
    }, [isReady]);
    React.useEffect(() => {
      if (isReady) editorRef.current.injectCSS(themeCSS, 'memento-theme');
    }, [isReady, themeCSS]);
    // Swipe down to close the keyboard (WKWebView has no keyboardDismissMode prop).
    React.useEffect(() => {
      if (isReady) editorRef.current.injectJS(SWIPE_DISMISS_SCRIPT);
    }, [isReady]);
    React.useEffect(() => {
      if (isReady && autoHeight) editorRef.current.injectJS(CARET_SCRIPT);
    }, [autoHeight, isReady]);

    // Expose the bridge to the parent so it can render FormattingToolbar
    React.useEffect(() => {
      onBridgeReady?.(editor);
    // onBridgeReady is stable (useCallback in parent), editor is stable
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useImperativeHandle(ref, () => ({
      getHTML: () => editor.getHTML(),
      beginDictation: () => editor.injectJS(BEGIN_DICTATION_BOOKMARK),
      insertDictation: (text: string) => new Promise<string>((resolve, reject) => {
        const requestId = `dictation-${++insertionSequence.current}`;
        const timer = setTimeout(() => {
          pendingInsertions.current.delete(requestId);
          reject(new Error('The editor did not confirm insertion. Your recording is saved for retry.'));
        }, 10000);
        pendingInsertions.current.set(requestId, { resolve, reject, timer });
        editor.injectJS(insertDictationScript(text, requestId));
      }),
      focus: () => {
        if (isReadyRef.current) editor.focus('end');
        else pendingFocus.current = true;
      },
      setContent: (html: string) => editor.setContent(html),
      getEditorBridge: () => editor,
    }));

    return (
      <View style={autoHeight ? styles.containerAuto : scrollEnabled ? styles.container : styles.containerExpand}>
        <RichText
          editor={editor}
          onMessage={handleEditorMessage}
          exclusivelyUseCustomOnMessage={false}
          style={[autoHeight ? styles.richTextAuto : scrollEnabled ? styles.richText : styles.richTextExpand, seeThrough && styles.transparent]}
          scrollEnabled={autoHeight ? false : scrollEnabled}
          bounces={!autoHeight}
          // tentap reloads the page once on iOS: wait for the new page's editor, not the old one's.
          onLoadStart={() => setEditorReady(false)}
        />
      </View>
    );
  }
);

// ─── Styles ───────────────────────────────────────────────────────────────────

const createStyles = (COLORS: ThemeColors) => StyleSheet.create({
  // scrollEnabled=true (default) — WebView fills remaining space
  container: { flex: 1 },
  richText: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  // autoHeight — the WebView is exactly as tall as its text (tentap's dynamicHeight).
  containerAuto: { flexShrink: 0 },
  richTextAuto: { backgroundColor: 'transparent' },

  // scrollEnabled=false — WebView grows with content for outer ScrollView
  containerExpand: {
    flexShrink: 0,
    minHeight: 200,
  },
  richTextExpand: {
    minHeight: 200,
    backgroundColor: COLORS.background,
  },
  transparent: {
    backgroundColor: 'transparent',
  },

  // Toolbar (used by FormattingToolbar exported above)
  toolbar: {
    borderTopWidth: 1,
    borderTopColor: COLORS.strokeWeaker,
    backgroundColor: COLORS.background,
  },
  toolbarContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    gap: 2,
  },
  divider: {
    width: 1,
    height: 20,
    backgroundColor: COLORS.strokeWeaker,
    marginHorizontal: 6,
  },

  toolBtn: {
    width: minTouchTarget(36),
    height: minTouchTarget(36),
    borderRadius: radius(8),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  toolBtnActive: {
    backgroundColor: COLORS.fillWeak,
    borderWidth: 1,
    borderColor: COLORS.strokeWeak,
  },
});
