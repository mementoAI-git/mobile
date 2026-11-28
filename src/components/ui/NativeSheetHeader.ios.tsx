import React from 'react';
import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Button, Host, NavigationStack, ProgressView, Spacer, Text, Toolbar, ToolbarItem } from '@expo/ui/swift-ui';
import {
  accessibilityLabel,
  buttonStyle,
  containerBackground,
  disabled,
  font,
  foregroundStyle,
  lineLimit,
  tint,
  toolbarTitleDisplayMode,
} from '@expo/ui/swift-ui/modifiers';
import { useResolvedAppearance, useThemeColors } from '@/hooks/use-theme-colors';
import { NativeSheetHeader as BaseNativeSheetHeader } from './NativeSheetHeader.base';
import type { NativeSheetHeaderProps } from './NativeSheetHeader.types';

// SwiftUI toolbars get Liquid Glass bar buttons from iOS 26.
const HAS_LIQUID_GLASS = parseFloat(String(Platform.Version)) >= 26;

/** Height of an iOS 26 sheet navigation bar, including its top margin. */
export const NATIVE_SHEET_TOOLBAR_HEIGHT = 64;

/**
 * iOS 26: a real SwiftUI navigation toolbar, the same one Apple's sheets use, so the buttons
 * get the full Liquid Glass treatment at the system size. With Done, close is the system
 * Button(role: .close) in the cancellation slot (left) and Done a prominent checkmark in the
 * confirmation slot (right). A close-only sheet puts close on the right, like Apple's
 * information sheets (Maps, Weather). The title is principal (centred).
 */
export function NativeSheetHeader(props: NativeSheetHeaderProps) {
  const colors = useThemeColors();
  const scheme = useResolvedAppearance() === 'light' ? 'light' : 'dark';
  if (!HAS_LIQUID_GLASS) return <BaseNativeSheetHeader {...props} />;
  const {
    title,
    onClose,
    closeLabel = 'Close',
    onConfirm,
    confirmLabel = 'Done',
    confirming = false,
    confirmDisabled = false,
    bare = false,
  } = props;
  return (
    <Host
      colorScheme={scheme}
      style={{ height: NATIVE_SHEET_TOOLBAR_HEIGHT, marginHorizontal: bare ? -16 : 0 }}
    >
      <NavigationStack>
        <Toolbar modifiers={[toolbarTitleDisplayMode('inline'), containerBackground(colors.sheet, 'navigation')]}>
          <Spacer />
          <Toolbar.Content>
            {onClose ? (
              <ToolbarItem placement={onConfirm ? 'cancellationAction' : 'topBarTrailing'}>
                <Button
                  role="close"
                  onPress={() => {
                    void Haptics.selectionAsync();
                    onClose();
                  }}
                  modifiers={[accessibilityLabel(closeLabel)]}
                />
              </ToolbarItem>
            ) : null}
            <ToolbarItem placement="principal">
              <Text modifiers={[font({ size: 20, weight: 'semibold', design: 'rounded' }), foregroundStyle(colors.textStrong), lineLimit(1)]}>
                {title}
              </Text>
            </ToolbarItem>
            {onConfirm ? (
              <ToolbarItem placement="confirmationAction">
                {confirming ? (
                  <ProgressView />
                ) : (
                  <Button
                    systemImage="checkmark"
                    label={confirmLabel}
                    onPress={() => {
                      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                      onConfirm();
                    }}
                    modifiers={[buttonStyle('glassProminent'), tint(colors.brand), disabled(confirmDisabled)]}
                  />
                )}
              </ToolbarItem>
            ) : null}
          </Toolbar.Content>
        </Toolbar>
      </NavigationStack>
    </Host>
  );
}
