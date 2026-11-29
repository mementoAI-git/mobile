import { useThemeColors } from '@/hooks/use-theme-colors';
import React from 'react';
import { Text, View } from 'react-native';
import Menu from 'lucide-react-native/icons/menu';
import { GlassIconButton } from '@/components/ui/GlassIconButton';
import { useUiStore } from '@/store';
import ArrowLeft from 'lucide-react-native/icons/arrow-left';
import { iconSize } from '@/constants/responsive';
import { TYPE } from '@/constants/typography';
import { getSettingsHeaderLayout } from '@/features/settings/settings-header-layout';
import { SCREEN_HEADER_ROW, SCREEN_HEADER_TITLE_GAP } from '@/components/ui/screen-header-layout';

interface SettingsSubpageHeaderProps {
  /** Omit for a back-only header (the person detail page shows the name below). */
  title?: string;
  /** Muted word after the title, like web's "People & groups". */
  accent?: string;
  /** Shows a back button. Omit it on top-level pages (the Settings hub) to show the app menu button instead. */
  onBack?: () => void;
  /** Right-side controls. */
  right?: React.ReactNode;
}

const layout = getSettingsHeaderLayout();

/** Back (or menu) button and page title, in the same row, type and position as the main screens' DashboardHeader. */
export const SettingsSubpageHeader = React.memo(function SettingsSubpageHeader({
  title,
  accent,
  onBack,
  right,
}: SettingsSubpageHeaderProps) {
  const COLORS = useThemeColors();
  const openMenu = useUiStore((s) => s.openMenu);
  return (
    <View style={SCREEN_HEADER_ROW}>
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: SCREEN_HEADER_TITLE_GAP, marginRight: right ? 8 : 0 }}>
        {/* iOS 26: Liquid Glass toolbar buttons (GlassIconButton); the app's round buttons elsewhere. */}
        {onBack ? (
          <GlassIconButton
            symbol="arrow.left"
            fallbackIcon={<ArrowLeft size={layout.iconSize} color={COLORS.textStrong} />}
            onPress={onBack}
            accessibilityLabel="Go back"
          />
        ) : (
          <GlassIconButton
            symbol="line.3.horizontal"
            fallbackIcon={<Menu size={iconSize(20)} color={COLORS.textStrong} strokeWidth={1.8} />}
            onPress={openMenu}
            accessibilityLabel="Open app menu"
          />
        )}
        {title ? (
          <Text numberOfLines={1} accessibilityRole="header" style={[TYPE.dashboardTitle, { color: COLORS.textStrong, flexShrink: 1 }]}>
            {title}
            {accent ? <Text style={{ color: COLORS.textWeak }}> {accent}</Text> : null}
          </Text>
        ) : null}
      </View>
      {right}
    </View>
  );
});
