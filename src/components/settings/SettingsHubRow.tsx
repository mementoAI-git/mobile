import { useThemeColors } from '@/hooks/use-theme-colors';
import React, { useCallback } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import * as Haptics from '@/lib/haptics';
import { TYPE } from '@/constants/typography';
import { useVoicePressTarget } from '@/features/voice-control/hooks';

const ROW_PADDING = 20;
const ICON_SIZE = 20;
const ICON_GAP = 16;
const TRAY_RADIUS = 20;
/** Dividers start under the label, past the icon, and stop at the chevrons' right edge, like WhatsApp. */
const DIVIDER_INSET = ROW_PADDING + ICON_SIZE + ICON_GAP;

interface SettingsHubRowProps {
  label: string;
  /** A 20px icon. */
  icon: React.ReactNode;
  onPress: () => void;
  showChevron?: boolean;
  disabled?: boolean;
  color?: string;
}

/** One row inside a SettingsGroupedList tray: icon, label and an optional chevron. */
export const SettingsHubRow = React.memo(function SettingsHubRow({
  label,
  icon,
  onPress,
  showChevron = true,
  disabled = false,
  color,
}: SettingsHubRowProps) {
  const colors = useThemeColors();

  // "Open profile", "tap Security": every settings row is reachable by voice.
  useVoicePressTarget(label, onPress, !disabled);
  const handlePress = useCallback(() => {
    Haptics.selectionAsync();
    onPress();
  }, [onPress]);

  return (
    <TouchableOpacity
      onPress={handlePress}
      disabled={disabled}
      activeOpacity={0.6}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={{
        minHeight: 56,
        flexDirection: 'row',
        alignItems: 'center',
        gap: ICON_GAP,
        paddingHorizontal: ROW_PADDING,
        opacity: disabled ? 0.6 : 1,
      }}
    >
      {icon}
      <Text numberOfLines={1} style={[TYPE.label, { flex: 1, color: color ?? colors.textStrong }]}>
        {label}
      </Text>
      {showChevron && (
        <ChevronRight size={20} color={colors.textWeak} strokeWidth={1.75} />
      )}
    </TouchableOpacity>
  );
});

/** A rounded tray holding related SettingsHubRows, with hairline dividers between them. */
export function SettingsGroupedList({ children }: { children: React.ReactNode }) {
  const colors = useThemeColors();
  const rows = React.Children.toArray(children).filter(Boolean);
  return (
    <View style={{ borderRadius: TRAY_RADIUS, overflow: 'hidden', backgroundColor: colors.fillWeak }}>
      {rows.map((row, index) => (
        <React.Fragment key={(row as React.ReactElement).key ?? index}>
          {index > 0 && (
            <View style={{ height: StyleSheet.hairlineWidth, marginLeft: DIVIDER_INSET, marginRight: ROW_PADDING, backgroundColor: colors.strokeWeak }} />
          )}
          {row}
        </React.Fragment>
      ))}
    </View>
  );
}
