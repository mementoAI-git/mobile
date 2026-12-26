import { useThemeColors } from '@/hooks/use-theme-colors';
import React, { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import { TouchableOpacity } from '@/components/ui/Touchable';
import * as Haptics from '@/lib/haptics';
import { TYPE } from '@/constants/typography';
import { useVoicePressTarget } from '@/features/voice-control/hooks';

const ROW_PADDING = 16;
const TRAY_RADIUS = 20;

/**
 * Settings subpages as iOS grouped lists, matching web's Swift settings (swift-list.tsx): one
 * fillWeak tray of rows with hairline dividers, and an optional quiet footnote under it.
 */
export function SettingsListGroup({
  children,
  footer,
  accessibilityLabel,
}: {
  children: React.ReactNode;
  footer?: React.ReactNode;
  accessibilityLabel?: string;
}) {
  const colors = useThemeColors();
  const rows = React.Children.toArray(children).filter(Boolean);
  return (
    <View style={{ gap: 8 }} accessibilityLabel={accessibilityLabel}>
      <View style={{ borderRadius: TRAY_RADIUS, overflow: 'hidden', backgroundColor: colors.fillWeak }}>
        {rows.map((row, index) => (
          <React.Fragment key={(row as React.ReactElement).key ?? index}>
            {index > 0 && (
              <View style={{ height: StyleSheet.hairlineWidth, marginLeft: ROW_PADDING, backgroundColor: colors.strokeWeak }} />
            )}
            {row}
          </React.Fragment>
        ))}
      </View>
      {footer ? (
        typeof footer === 'string' ? (
          <Text style={{ ...TYPE.bodySmall, color: colors.textWeak, paddingHorizontal: ROW_PADDING }}>{footer}</Text>
        ) : (
          <View style={{ paddingHorizontal: ROW_PADDING }}>{footer}</View>
        )
      ) : null}
    </View>
  );
}

interface SettingsListRowProps {
  label: string;
  /** Shown on the right in the weak ink, such as the saved value. */
  value?: React.ReactNode;
  /** An action word on the right in the brand colour ("Change password"), instead of a chevron. */
  action?: string;
  /** Anything else on the right, such as a lock or a menu button. */
  trailing?: React.ReactNode;
  onPress?: () => void;
  /** Destructive rows (Delete account) use the error colour. */
  tone?: 'default' | 'destructive';
  showChevron?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
}

/** One row of a SettingsListGroup: label on the left; a value and chevron, or an action, on the right. */
export const SettingsListRow = React.memo(function SettingsListRow({
  label,
  value,
  action,
  trailing,
  onPress,
  tone = 'default',
  showChevron = Boolean(onPress) && !action && tone === 'default',
  disabled = false,
  accessibilityLabel,
}: SettingsListRowProps) {
  const colors = useThemeColors();
  useVoicePressTarget(label, onPress ?? noop, Boolean(onPress) && !disabled);
  const handlePress = useCallback(() => {
    if (!onPress) return;
    Haptics.selectionAsync();
    onPress();
  }, [onPress]);

  const content = (
    <>
      <Text
        numberOfLines={1}
        style={[TYPE.body, { flexShrink: 0, color: tone === 'destructive' ? colors.error : colors.textStrong }]}
      >
        {label}
      </Text>
      <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 6 }}>
        {typeof value === 'string' ? (
          <Text numberOfLines={1} style={[TYPE.body, { flexShrink: 1, color: colors.textWeak, textAlign: 'right' }]}>
            {value}
          </Text>
        ) : (
          value ?? null
        )}
        {action ? <Text style={[TYPE.body, { color: colors.brand }]}>{action}</Text> : null}
        {trailing ?? null}
        {showChevron ? <ChevronRight size={18} color={colors.textMuted} strokeWidth={2} /> : null}
      </View>
    </>
  );

  const style = {
    minHeight: 52,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 12,
    paddingHorizontal: ROW_PADDING,
    paddingVertical: 8,
    opacity: disabled ? 0.5 : 1,
  };

  if (!onPress) return <View style={style}>{content}</View>;
  return (
    <TouchableOpacity
      onPress={handlePress}
      disabled={disabled}
      activeOpacity={0.6}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      style={style}
    >
      {content}
    </TouchableOpacity>
  );
});

function noop() {}
