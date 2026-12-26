import React from 'react';
import { View } from 'react-native';
import { Button, Host, Image, Menu } from '@expo/ui/swift-ui';
import { accessibilityLabel as a11yLabel, background as backgroundModifier, font, foregroundStyle, frame, shapes } from '@expo/ui/swift-ui/modifiers';
import { useResolvedAppearance } from '@/hooks/use-theme-colors';
import { toSwiftColor } from '@/lib/swift-color';
import type { OptionsMenuButtonProps } from './OptionsMenuButton.types';

/** iOS: a ••• button that opens the system menu, as in Photos and Notes. */
export function OptionsMenuButton({ accessibilityLabel, items, iconColor, background, size = 36 }: OptionsMenuButtonProps) {
  const scheme = useResolvedAppearance() === 'light' ? 'light' : 'dark';
  const tap = Math.max(size, 44);
  return (
    <View style={{ margin: -(tap - size) / 2 }}>
      <Host matchContents colorScheme={scheme}>
        <Menu
          modifiers={[a11yLabel(accessibilityLabel)]}
          label={(
            <Image
              systemName="ellipsis"
              modifiers={[
                font({ size: 17, weight: 'semibold' }),
                foregroundStyle(toSwiftColor(iconColor)),
                frame({ width: size, height: size }),
                ...(background ? [backgroundModifier(toSwiftColor(background), shapes.circle())] : []),
                frame({ width: tap, height: tap }),
              ]}
            />
          )}
        >
          {items.map((item) => (
            <Button
              key={item.label}
              label={item.label}
              systemImage={item.systemImage as never}
              role={item.destructive ? 'destructive' : undefined}
              onPress={item.onPress}
            />
          ))}
        </Menu>
      </Host>
    </View>
  );
}
