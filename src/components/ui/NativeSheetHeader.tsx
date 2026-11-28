import React from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import Check from 'lucide-react-native/icons/check';
import X from 'lucide-react-native/icons/x';
import { Button } from '@/components/ui/Button';
import { TYPE } from '@/constants/typography';
import { useThemeColors } from '@/hooks/use-theme-colors';
import type { NativeSheetHeaderProps } from './NativeSheetHeader.types';

const ROUND = { width: 44, height: 44, minHeight: 44, paddingHorizontal: 0 } as const;

/** Android (and web): the same bar with the app's round buttons. iOS uses NativeSheetHeader.ios.tsx. */
export function NativeSheetHeader({
  title,
  onClose,
  closeLabel = 'Close',
  onConfirm,
  confirmLabel = 'Save',
  confirming = false,
  bare = false,
}: NativeSheetHeaderProps) {
  const colors = useThemeColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingHorizontal: bare ? 0 : 16, gap: 12 }}>
      {onClose ? <Button
        iconOnly
        variant="secondary"
        rounded="full"
        accessibilityLabel={closeLabel}
        style={ROUND}
        onPress={() => {
          Haptics.selectionAsync();
          onClose?.();
        }}
      >
        <X size={20} color={colors.textStrong} />
      </Button> : <View style={{ width: 44 }} />}
      <Text
        numberOfLines={1}
        accessibilityRole="header"
        style={[TYPE.sheetTitle, { flex: 1, textAlign: 'center', color: colors.textStrong }]}
      >
        {title}
      </Text>
      {onConfirm ? (
        <Button iconOnly rounded="full" accessibilityLabel={confirmLabel} style={ROUND} disabled={confirming} onPress={onConfirm}>
          {confirming ? <ActivityIndicator color={colors.textInverse} /> : <Check size={20} color={colors.textInverse} />}
        </Button>
      ) : (
        <View style={{ width: 44 }} />
      )}
    </View>
  );
}
