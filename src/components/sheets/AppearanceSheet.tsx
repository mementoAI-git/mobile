import React, { useCallback } from 'react';
import { View } from 'react-native';
import Sun from 'lucide-react-native/icons/sun';
import CloudMoon from 'lucide-react-native/icons/cloud-moon';
import CloudSun from 'lucide-react-native/icons/cloud-sun';
import Moon from 'lucide-react-native/icons/moon';
import Monitor from 'lucide-react-native/icons/monitor';
import Check from 'lucide-react-native/icons/check';
import { Button } from '@/components/ui/Button';
import { SHEET_FILL } from './SheetActions';
import { SheetHeader } from './SheetHeader';
import { SHEET_GROUP_GAP } from '@/features/layout/sheet-safe-area';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useAppearanceStore } from '@/store/appearance.store';
import type { AppearancePreference } from '@/features/appearance/appearance';

const OPTIONS = [
  { value: 'system', label: 'System', icon: Monitor },
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'light-sky', label: 'Light Sky', icon: CloudSun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'deep-sky', label: 'Deep Sky', icon: CloudMoon },
] as const;

function AppearanceOption({ value, label, icon: Icon }: (typeof OPTIONS)[number]) {
  const colors = useThemeColors();
  const preference = useAppearanceStore((s) => s.preference);
  const select = useCallback(() => useAppearanceStore.getState().setPreference(value as AppearancePreference), [value]);
  return (
    <Button variant="ghost" size="menu" className={preference === value ? 'justify-start bg-fill-weak' : 'justify-start'}
      leftIcon={<Icon size={21} color={colors.textStrong} />}
      rightIcon={preference === value ? <Check size={18} color={colors.brand} /> : undefined}
      accessibilityLabel={`${label}${preference === value ? ', selected' : ''}`} onPress={select}>
      {label}
    </Button>
  );
}

export function AppearanceSheet({ onClose }: { onClose: () => void }) {
  return (
    <View style={{ ...SHEET_FILL, gap: SHEET_GROUP_GAP }}>
      {/* The choice applies as it is tapped; Done just dismisses, as in iOS Settings sheets. */}
      <SheetHeader title="Appearance" onClose={onClose} closeLabel="Close appearance" onDone={onClose} />
      <View accessibilityRole="radiogroup" style={{ gap: 4 }}>
        {OPTIONS.map((option) => <AppearanceOption key={option.value} {...option} />)}
      </View>
    </View>
  );
}
