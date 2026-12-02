import React, { useMemo } from 'react';
import { View } from 'react-native';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { RULED_MARGIN_X, RULED_PITCH, ruledLineColor, ruledMarginColor } from '@/features/editor/ruled-paper';

/**
 * The ruled notebook page shared by Add story (editor) and the story page: the soft brand
 * margin line down the whole page, and a rule one body line apart from `bodyTop` to the
 * end of the page (`pageHeight`). Place it as the first child of the scroll content so
 * the lines move with the text. Title rules are the title's own bottom border.
 */
export const RuledPaper = React.memo(function RuledPaper({ bodyTop, pageHeight }: { bodyTop: number; pageHeight: number }) {
  const colors = useThemeColors();
  const offsets = useMemo(() => {
    const count = Math.max(0, Math.ceil((pageHeight - bodyTop) / RULED_PITCH) + 1);
    return Array.from({ length: count }, (_, index) => (index + 1) * RULED_PITCH - 1);
  }, [bodyTop, pageHeight]);
  const rule = ruledLineColor(colors);
  return (
    <>
      <View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, left: RULED_MARGIN_X, width: 1, backgroundColor: ruledMarginColor(colors) }} />
      <View pointerEvents="none" style={{ position: 'absolute', top: bodyTop, left: 0, right: 0, bottom: 0, overflow: 'hidden' }}>
        {offsets.map((top) => (
          <View key={top} style={{ position: 'absolute', top, left: 0, right: 0, height: 1, backgroundColor: rule }} />
        ))}
      </View>
    </>
  );
});
