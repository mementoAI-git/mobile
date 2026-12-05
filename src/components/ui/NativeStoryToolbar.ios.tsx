import React from 'react';
import { Platform } from 'react-native';
import * as Haptics from '@/lib/haptics';
import { useBridgeState, type EditorBridge } from '@10play/tentap-editor';
import { Button, Divider, HStack, Host, Image, Menu, ScrollView } from '@expo/ui/swift-ui';
import {
  accessibilityLabel,
  background,
  buttonStyle,
  contentShape,
  disabled as disabledModifier,
  frame,
  glassEffect,
  opacity,
  padding,
  shapes,
} from '@expo/ui/swift-ui/modifiers';
import type { SFSymbol } from 'sf-symbols-typescript';
import { useResolvedAppearance, useThemeColors } from '@/hooks/use-theme-colors';
import {
  NATIVE_STORY_TOOL_SIZE as TOOL,
  NATIVE_STORY_TOOLBAR_HEIGHT,
  NATIVE_STORY_TOOLBAR_INSET,
  type NativeStoryToolbarProps,
} from './NativeStoryToolbar.types';

/** Liquid Glass arrives in iOS 26; earlier versions keep the React Native bar. */
export const HAS_NATIVE_STORY_TOOLBAR = parseFloat(String(Platform.Version)) >= 26;

/** SF Symbols at the iOS toolbar size. */
const GLYPH = 19;

function Tool({
  symbol,
  label,
  active = false,
  disabled = false,
  onPress,
}: {
  symbol: SFSymbol;
  label: string;
  active?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const colors = useThemeColors();
  return (
    <Button
      onPress={() => {
        void Haptics.selectionAsync();
        onPress();
      }}
      modifiers={[
        buttonStyle('plain'),
        frame({ width: TOOL, height: TOOL }),
        contentShape(shapes.circle()),
        ...(active ? [background(colors.fillWeak, shapes.circle())] : []),
        accessibilityLabel(active ? `${label}, on` : label),
        disabledModifier(disabled),
        opacity(disabled ? 0.35 : 1),
      ]}
    >
      <Image systemName={symbol} size={GLYPH} color={active ? colors.textStrong : colors.textBase} />
    </Button>
  );
}

const FORMATS: { symbol: SFSymbol; label: string; key: string }[] = [
  { symbol: 'bold', label: 'Bold', key: 'bold' },
  { symbol: 'italic', label: 'Italic', key: 'italic' },
  { symbol: 'underline', label: 'Underline', key: 'underline' },
  { symbol: 'strikethrough', label: 'Strikethrough', key: 'strike' },
  { symbol: 'list.bullet', label: 'Bulleted list', key: 'bullet' },
  { symbol: 'list.number', label: 'Numbered list', key: 'ordered' },
  { symbol: 'text.quote', label: 'Quote', key: 'quote' },
];

function FormatTools({ editor }: { editor: EditorBridge }) {
  const s = useBridgeState(editor);
  const state: Record<string, [boolean, () => void]> = {
    bold: [s.isBoldActive, () => editor.toggleBold()],
    italic: [s.isItalicActive, () => editor.toggleItalic()],
    underline: [s.isUnderlineActive, () => editor.toggleUnderline()],
    strike: [s.isStrikeActive, () => editor.toggleStrike()],
    bullet: [s.isBulletListActive, () => editor.toggleBulletList()],
    ordered: [s.isOrderedListActive, () => editor.toggleOrderedList()],
    quote: [s.isBlockquoteActive, () => editor.toggleBlockquote()],
  };
  return (
    <>
      {FORMATS.map(({ symbol, label, key }) => (
        <Tool key={key} symbol={symbol} label={label} active={state[key][0]} onPress={state[key][1]} />
      ))}
    </>
  );
}

/**
 * iOS 26: the story editor's bottom toolbar as SwiftUI. One Liquid Glass capsule
 * (56pt) of 44pt buttons with SF Symbols, like Notes' formatting bar: the add menu
 * (system Menu), dictation, then the formatting tools, which scroll if they overflow.
 */
export function NativeStoryToolbar({
  editor,
  onGallery,
  onCamera,
  onAudio,
  onFile,
  isRecording = false,
  audioDisabled = false,
}: NativeStoryToolbarProps) {
  const colors = useThemeColors();
  const scheme = useResolvedAppearance() === 'light' ? 'light' : 'dark';
  return (
    <Host colorScheme={scheme} style={{ height: NATIVE_STORY_TOOLBAR_HEIGHT }}>
      <HStack
        spacing={0}
        modifiers={[
          padding({ horizontal: NATIVE_STORY_TOOLBAR_INSET }),
          frame({ height: NATIVE_STORY_TOOLBAR_HEIGHT }),
          glassEffect({ glass: { variant: 'regular' }, shape: 'capsule' }),
        ]}
      >
        <Menu
          modifiers={[accessibilityLabel('Add attachment')]}
          label={(
            <Image
              systemName="plus"
              size={GLYPH}
              color={colors.activeText}
              modifiers={[
                frame({ width: TOOL - 4, height: TOOL - 4 }),
                background(colors.activeFill, shapes.circle()),
                frame({ width: TOOL, height: TOOL }),
              ]}
            />
          )}
        >
          <Button label="Gallery" systemImage="photo.on.rectangle" onPress={onGallery} />
          <Button label="Camera" systemImage="camera" onPress={onCamera} />
          <Button label={isRecording ? 'Listening' : 'Audio'} systemImage="waveform" onPress={onAudio} />
          <Button label="Files" systemImage="paperclip" onPress={onFile} />
        </Menu>
        <Tool
          symbol={isRecording ? 'mic.fill' : 'mic'}
          label={isRecording ? 'Stop recording audio' : 'Record audio'}
          active={isRecording}
          disabled={audioDisabled}
          onPress={() => onAudio?.()}
        />
        <Divider modifiers={[frame({ height: 20 }), padding({ horizontal: 4 })]} />
        <ScrollView axes="horizontal" showsIndicators={false}>
          <HStack spacing={0}>
            {editor ? (
              <FormatTools editor={editor} />
            ) : (
              FORMATS.map(({ symbol, label, key }) => (
                <Tool key={key} symbol={symbol} label={label} disabled onPress={() => undefined} />
              ))
            )}
          </HStack>
        </ScrollView>
      </HStack>
    </Host>
  );
}
