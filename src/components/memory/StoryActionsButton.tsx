import React, { useCallback } from 'react';
import { View } from 'react-native';
import * as Haptics from '@/lib/haptics';
import MoreHorizontal from 'lucide-react-native/icons/ellipsis';
import MoreVertical from 'lucide-react-native/icons/ellipsis-vertical';
import { TouchableOpacity } from '@/components/ui/Touchable';
import { useUiStore } from '@/store';
import { STORY_ACTIONS_TAP_SIZE, type StoryActionsButtonProps } from './StoryActionsButton.types';

/**
 * Android (and web): the ••• opens the story actions sheet. iOS shows the system
 * menu instead (StoryActionsButton.ios.tsx).
 */
export function StoryActionsButton({
  memory, accessibilityLabel, size = 32, iconSize = 14, iconColor, background, vertical, style, className,
}: StoryActionsButtonProps) {
  const open = useCallback(() => {
    void Haptics.selectionAsync();
    useUiStore.getState().openSheet('memory-actions', { memory });
  }, [memory]);
  const Icon = vertical ? MoreVertical : MoreHorizontal;
  const slop = Math.max(0, (STORY_ACTIONS_TAP_SIZE - size) / 2);
  return (
    <TouchableOpacity
      onPress={open}
      hitSlop={slop}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={style}
      className={className}
    >
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: background, alignItems: 'center', justifyContent: 'center' }}>
        <Icon size={iconSize} color={iconColor} />
      </View>
    </TouchableOpacity>
  );
}
