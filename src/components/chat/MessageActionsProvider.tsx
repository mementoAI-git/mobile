import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type PropsWithChildren } from 'react';
import { AccessibilityInfo, BackHandler, Keyboard, Platform, StyleSheet, Text, View, findNodeHandle, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';
import Copy from 'lucide-react-native/icons/copy';
import Reply from 'lucide-react-native/icons/corner-up-left';
import Plus from 'lucide-react-native/icons/plus';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from '@/lib/haptics';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import { Pressable, TouchableOpacity } from '@/components/ui/Touchable';
import { useUiStore } from '@/store/ui.store';
import { useResolvedAppearance, useThemeColors } from '@/hooks/use-theme-colors';
import { TYPE } from '@/constants/typography';
import { getMessageMenuLayout, isSavedMessageId, MESSAGE_TAPBACK_GAP, MESSAGE_TAPBACK_HEIGHT, QUICK_MESSAGE_REACTIONS, toggleMessageReaction } from '@/features/chat/message-actions';
import { displayedReaction, useMessageReactionsStore } from '@/store/message-reactions.store';
import { put } from '@/api/mutations';
import endpoint from '@/api/endpoint';
import { toast } from '@/components/ui/Toast';

interface MessageActionTarget {
  view: View;
  text: string;
  reactionKey: string;
  /** The saved message, when the server has it; reactions sync through it. */
  messageId?: string;
  /** What the server has for the member's reaction. */
  savedReaction?: string;
  onReply?: () => void;
}

// iOS 26: the tapback and the actions card are Liquid Glass, like Messages. Elsewhere they
// are the popover surface with a hairline border and the soft card shadow.
const USE_LIQUID_GLASS = Platform.OS === 'ios' && (() => {
  try { return isLiquidGlassAvailable(); } catch { return false; }
})();
const CARD_RADIUS = 22;
const ROW_HEIGHT = 44;

const MessageActionsContext = createContext<((target: MessageActionTarget) => void) | null>(null);
export const useMessageActions = () => useContext(MessageActionsContext);

/**
 * `bottomInset` is the space the composer floats over at the bottom; the menu keeps clear
 * of it and opens above the message instead.
 */
export function MessageActionsProvider({ children, bottomInset = 0 }: PropsWithChildren<{ bottomInset?: number }>) {
  const colors = useThemeColors();
  const viewport = useWindowDimensions();
  const rootRef = useRef<View>(null);
  const menuRef = useRef<View>(null);
  const emojiTargetRef = useRef<MessageActionTarget | null>(null);
  const mountedRef = useRef(true);
  const bottomInsetRef = useRef(bottomInset);
  bottomInsetRef.current = bottomInset;
  const [menu, setMenu] = useState<(MessageActionTarget & { x: number; y: number; width: number; height: number; viewport: { width: number; height: number } }) | null>(null);
  // The actions card alone (Reply, Copy); the tapback has a fixed height.
  const [menuHeight, setMenuHeight] = useState(ROW_HEIGHT * 2 + 1);
  const localReaction = useMessageReactionsStore((state) => menu ? state.reactions[menu.reactionKey] : undefined);
  const selectedReaction = menu ? displayedReaction(localReaction, menu.savedReaction) : undefined;
  const react = useCallback((target: MessageActionTarget, emoji: string) => {
    const store = useMessageReactionsStore.getState();
    const current = displayedReaction(store.reactions[target.reactionKey], target.savedReaction);
    const next = toggleMessageReaction(current, emoji) ?? null;
    store.setReaction(target.reactionKey, next);
    if (!isSavedMessageId(target.messageId)) return;
    put(endpoint.messageReaction.replace(':id', target.messageId), { emoji: next }).catch(() => {
      // Back to what was there, so the badge never shows a reaction that wasn't saved.
      useMessageReactionsStore.getState().setReaction(target.reactionKey, current ?? null);
      toast('Couldn’t save your reaction. Please try again.', 'error');
    });
  }, []);

  useEffect(() => { mountedRef.current = true; return () => { mountedRef.current = false; }; }, []);
  const closeMenu = useCallback(() => {
    setMenu(null);
    if (menu?.view) {
      if (Platform.OS === 'web') menu.view.focus();
      else {
        const node = findNodeHandle(menu.view);
        if (node) AccessibilityInfo.setAccessibilityFocus(node);
      }
    }
  }, [menu]);
  const dismiss = useCallback(() => { Haptics.selectionAsync(); closeMenu(); }, [closeMenu]);

  const openMenu = useCallback((target: MessageActionTarget) => {
    target.view.measureInWindow((x, y, width, height) => {
      rootRef.current?.measureInWindow((rootX, rootY, rootWidth, rootHeight) => {
        if (!mountedRef.current) return;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        setMenu({ ...target, x: x - rootX, y: y - rootY, width, height, viewport: { width: rootWidth, height: Math.max(0, rootHeight - bottomInsetRef.current) } });
      });
    });
  }, []);

  useEffect(() => {
    if (!menu) return;
    const frame = requestAnimationFrame(() => {
      if (Platform.OS === 'web') menuRef.current?.focus();
      else {
        const node = findNodeHandle(menuRef.current);
        if (node) AccessibilityInfo.setAccessibilityFocus(node);
      }
    });
    const back = BackHandler.addEventListener('hardwareBackPress', () => { closeMenu(); return true; });
    const keyboard = Keyboard.addListener('keyboardDidShow', closeMenu);
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') closeMenu(); };
    if (Platform.OS === 'web') document.addEventListener('keydown', onKey);
    return () => {
      cancelAnimationFrame(frame);
      back.remove();
      keyboard.remove();
      if (Platform.OS === 'web') document.removeEventListener('keydown', onKey);
    };
  }, [menu, closeMenu]);

  useEffect(() => { setMenu(null); }, [viewport.width, viewport.height]);

  const handleReply = useCallback(() => { closeMenu(); menu?.onReply?.(); }, [closeMenu, menu]);
  const handleCopy = useCallback(() => {
    if (!menu) return;
    Clipboard.setStringAsync(menu.text.trim()).catch(() => toast('Couldn’t copy your message. Please try again.', 'error'));
    closeMenu();
  }, [closeMenu, menu]);
  const handleReaction = useCallback((emoji: string) => {
    if (menu) react(menu, emoji);
    closeMenu();
  }, [closeMenu, menu, react]);
  const handleSelectEmoji = useCallback((emoji: string) => {
    const target = emojiTargetRef.current;
    if (target) react(target, emoji);
    emojiTargetRef.current = null;
  }, [react]);
  const handleMoreEmoji = useCallback(() => {
    emojiTargetRef.current = menu;
    closeMenu();
    useUiStore.getState().openSheet('emoji-picker', { managed: true, onSelectEmoji: handleSelectEmoji });
  }, [closeMenu, menu, handleSelectEmoji]);
  const layout = useMemo(() => menu ? getMessageMenuLayout(menu, menu.viewport, menuHeight) : null, [menu, menuHeight]);

  return (
    <MessageActionsContext.Provider value={openMenu}>
      <View ref={rootRef} collapsable={false} className="flex-1">
        <View className="flex-1" accessibilityElementsHidden={Boolean(menu)} importantForAccessibility={menu ? 'no-hide-descendants' : 'auto'}>
          {children}
        </View>
        {menu && layout && (
          <View style={[StyleSheet.absoluteFill, { zIndex: 100 }]}>
            <Pressable accessibilityLabel="Dismiss message actions" accessibilityRole="button" onPress={dismiss} style={StyleSheet.absoluteFill} />
            <Animated.View
              key={menu.reactionKey}
              entering={FadeIn.duration(150).reduceMotion(ReduceMotion.System)}
              exiting={FadeOut.duration(150).reduceMotion(ReduceMotion.System)}
              style={StyleSheet.absoluteFill}
              pointerEvents="box-none"
            >
              <View ref={menuRef} accessibilityLabel="Message actions" accessibilityViewIsModal onAccessibilityEscape={dismiss} style={StyleSheet.absoluteFill} pointerEvents="box-none">
                {layout.tapback ? (
                  <View style={{ position: 'absolute', ...layout.tapback }}>
                    <Tapback selectedReaction={selectedReaction} onReact={handleReaction} onMore={handleMoreEmoji} />
                  </View>
                ) : null}
                <View style={{ position: 'absolute', ...layout.card, gap: MESSAGE_TAPBACK_GAP }}>
                  {layout.split ? null : (
                    <View style={{ alignSelf: 'flex-end' }}>
                      <Tapback selectedReaction={selectedReaction} onReact={handleReaction} onMore={handleMoreEmoji} />
                    </View>
                  )}
                  <MenuSurface radius={CARD_RADIUS}>
                    <View onLayout={(event) => setMenuHeight(event.nativeEvent.layout.height)}>
                      <MenuRow label="Reply" icon={<Reply size={19} color={colors.textStrong} strokeWidth={1.8} />} onPress={handleReply} disabled={!menu.onReply} />
                      <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.strokeWeak }} />
                      <MenuRow label="Copy" icon={<Copy size={19} color={colors.textStrong} strokeWidth={1.8} />} onPress={handleCopy} disabled={!menu.text.trim()} />
                    </View>
                  </MenuSurface>
                </View>
              </View>
            </Animated.View>
          </View>
        )}
      </View>
    </MessageActionsContext.Provider>
  );
}

/** Liquid Glass on iOS 26; the popover surface with a hairline border elsewhere. */
function MenuSurface({ radius, children }: PropsWithChildren<{ radius: number }>) {
  const colors = useThemeColors();
  const scheme = useResolvedAppearance() === 'light' ? 'light' : 'dark';
  if (USE_LIQUID_GLASS) {
    return (
      <View style={{ borderRadius: radius, overflow: 'hidden' }}>
        <GlassView pointerEvents="none" glassEffectStyle="regular" colorScheme={scheme} style={[StyleSheet.absoluteFill, { borderRadius: radius }]} />
        {children}
      </View>
    );
  }
  return (
    <View style={{ borderRadius: radius, overflow: 'hidden', backgroundColor: colors.popover, borderColor: colors.strokeWeak, borderWidth: 1, shadowColor: colors.shadow, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.07, shadowRadius: 16, elevation: 3 }}>
      {children}
    </View>
  );
}

/** The Messages tapback: a glass capsule of quick reactions and + for the full picker. */
function Tapback({ selectedReaction, onReact, onMore }: { selectedReaction?: string; onReact: (emoji: string) => void; onMore: () => void }) {
  const colors = useThemeColors();
  return (
    <MenuSurface radius={MESSAGE_TAPBACK_HEIGHT / 2}>
      <View accessibilityRole="toolbar" accessibilityLabel="Reactions" style={{ height: MESSAGE_TAPBACK_HEIGHT, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4 }}>
        {QUICK_MESSAGE_REACTIONS.map((emoji) => (
          <QuickReaction key={emoji} emoji={emoji} selected={selectedReaction === emoji} onReact={onReact} />
        ))}
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="More reactions"
          activeOpacity={0.6}
          onPress={() => { void Haptics.selectionAsync(); onMore(); }}
          style={tapbackStyles.reaction}
        >
          <Plus size={20} color={colors.textBase} strokeWidth={2} />
        </TouchableOpacity>
      </View>
    </MenuSurface>
  );
}

/** An iOS context-menu row: 44pt, 17pt label on the left, the symbol on the right. */
function MenuRow({ label, icon, onPress, disabled }: { label: string; icon: React.ReactNode; onPress: () => void; disabled?: boolean }) {
  const colors = useThemeColors();
  return (
    // Plain style objects: the app's Pressable wrapper drops function styles on native, which
    // left these rows unlaid-out (icon under the label, no padding).
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      activeOpacity={0.6}
      onPress={() => { void Haptics.selectionAsync(); onPress(); }}
      style={[tapbackStyles.row, disabled && { opacity: 0.35 }]}
    >
      <Text style={[TYPE.toolbarButton, { color: colors.textStrong }]}>{label}</Text>
      {icon}
    </TouchableOpacity>
  );
}

function QuickReaction({ emoji, selected, onReact }: { emoji: string; selected: boolean; onReact: (emoji: string) => void }) {
  const colors = useThemeColors();
  const handlePress = useCallback(() => { void Haptics.selectionAsync(); onReact(emoji); }, [emoji, onReact]);
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={`${selected ? 'Remove' : 'React with'} ${emoji}`}
      accessibilityState={{ selected }}
      activeOpacity={0.6}
      onPress={handlePress}
      style={[tapbackStyles.reaction, selected && { backgroundColor: colors.fillWeak }]}
    >
      {/* Emoji glyphs sit high in their line box; nudge them onto the capsule's centre line,
          level with the + beside them. */}
      <Text style={[TYPE.uiTitle, styles_emoji]}>{emoji}</Text>
    </TouchableOpacity>
  );
}

const styles_emoji = { transform: [{ scale: 0.9 }, { translateY: 1.5 }] } as const;

const tapbackStyles = StyleSheet.create({
  row: {
    minHeight: ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 16,
  },
  reaction: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
