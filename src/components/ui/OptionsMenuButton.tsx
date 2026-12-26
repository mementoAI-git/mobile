import React, { useCallback } from 'react';
import { View } from 'react-native';
import MoreHorizontal from 'lucide-react-native/icons/ellipsis';
import * as Haptics from '@/lib/haptics';
import { TouchableOpacity } from '@/components/ui/Touchable';
import { useUiStore } from '@/store';
import type { OptionsMenuButtonProps } from './OptionsMenuButton.types';

/**
 * Android: the ••• opens the options as a list sheet. iOS shows the system menu instead
 * (OptionsMenuButton.ios.tsx).
 */
export function OptionsMenuButton({ accessibilityLabel, items, iconColor, background, size = 36 }: OptionsMenuButtonProps) {
  const open = useCallback(() => {
    void Haptics.selectionAsync();
    useUiStore.getState().openSheet('select', {
      title: accessibilityLabel,
      options: items.map((item, index) => ({ label: item.label, value: String(index) })),
      // The list sheet closes after a choice; wait for it so the next sheet can open.
      onValueChange: (value: string) => setTimeout(() => items[Number(value)]?.onPress(), 350),
    });
  }, [accessibilityLabel, items]);
  return (
    <TouchableOpacity
      onPress={open}
      hitSlop={Math.max(0, (44 - size) / 2)}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
    >
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: background, alignItems: 'center', justifyContent: 'center' }}>
        <MoreHorizontal size={20} color={iconColor} />
      </View>
    </TouchableOpacity>
  );
}
