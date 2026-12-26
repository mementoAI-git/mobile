import React, { useCallback } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as Haptics from '@/lib/haptics';
import { ResponsiveScreen } from '@/components/ui';
import { Switch } from '@/components/ui/Switch';
import { SettingsSubpageHeader } from '@/components/settings/SettingsSubpageHeader';
import { SettingsListGroup, SettingsListRow } from '@/components/settings/SettingsList';
import { useHapticsStore } from '@/store/haptics.store';

/** Settings › Preferences: how the app feels to use. Saved on this device. */
export default function PreferencesSettingsScreen() {
  const router = useRouter();
  const hapticsOn = useHapticsStore((state) => state.enabled);
  const setHaptics = useHapticsStore((state) => state.setEnabled);

  const handleBack = useCallback(() => {
    Haptics.selectionAsync();
    if (router.canGoBack()) router.back();
    else router.replace('/settings');
  }, [router]);

  const handleHapticsChange = useCallback((next: boolean) => {
    setHaptics(next);
    // Turning them on answers with one, so people feel what they turned on.
    if (next) void Haptics.selectionAsync();
  }, [setHaptics]);

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <SettingsSubpageHeader title="Preferences" onBack={handleBack} />
      <View className="flex-1">
        <ResponsiveScreen maxWidth={720}>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: 16, paddingBottom: 48 }}>
            {/* The same grouped list as the other Settings pages. */}
            <SettingsListGroup footer="Feel a light tap when you press buttons and finish actions.">
              <SettingsListRow
                label="Haptics"
                trailing={(
                  <Switch
                    value={hapticsOn}
                    onValueChange={handleHapticsChange}
                    disableHaptics
                    voiceLabel="Haptics"
                    accessibilityLabel="Haptics"
                    accessibilityHint="Turns vibration feedback on taps on or off"
                  />
                )}
              />
            </SettingsListGroup>
          </ScrollView>
        </ResponsiveScreen>
      </View>
    </SafeAreaView>
  );
}
