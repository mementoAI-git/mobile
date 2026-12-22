import React, { useCallback } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as Haptics from '@/lib/haptics';
import { ResponsiveScreen } from '@/components/ui';
import { Switch } from '@/components/ui/Switch';
import { SettingsSubpageHeader } from '@/components/settings/SettingsSubpageHeader';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { TYPE } from '@/constants/typography';
import { useHapticsStore } from '@/store/haptics.store';
import { useReflectionCardStyleStore } from '@/store/reflection-card-style.store';

/** Settings › Preferences: how the app feels to use. Saved on this device. */
export default function PreferencesSettingsScreen() {
  const colors = useThemeColors();
  const router = useRouter();
  const hapticsOn = useHapticsStore((state) => state.enabled);
  const setHaptics = useHapticsStore((state) => state.setEnabled);
  const boldCard = useReflectionCardStyleStore((state) => state.bold);
  const setBoldCard = useReflectionCardStyleStore((state) => state.setBold);
  const heroPage = useReflectionCardStyleStore((state) => state.heroPage);
  const setHeroPage = useReflectionCardStyleStore((state) => state.setHeroPage);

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
            {/* One Settings tray (20px radius, 56px rows), like chat settings. */}
            <View style={{ backgroundColor: colors.fillWeak, borderRadius: 20, overflow: 'hidden' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingHorizontal: 16, paddingVertical: 12 }}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={[TYPE.rowTitle, { color: colors.textStrong }]}>Haptics</Text>
                  <Text style={[TYPE.bodySmall, { color: colors.textWeak }]}>Feel a light tap when you press buttons and finish actions.</Text>
                </View>
                <Switch
                  value={hapticsOn}
                  onValueChange={handleHapticsChange}
                  disableHaptics
                  voiceLabel="Haptics"
                  accessibilityLabel="Haptics"
                  accessibilityHint="Turns vibration feedback on taps on or off"
                />
              </View>
              <View style={{ height: 1, marginLeft: 16, backgroundColor: colors.strokeWeaker }} />
              {/* An experiment: option B for the Topics reflection card, to compare with the current one. */}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingHorizontal: 16, paddingVertical: 12 }}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={[TYPE.rowTitle, { color: colors.textStrong }]}>Bold question card</Text>
                  <Text style={[TYPE.bodySmall, { color: colors.textWeak }]}>Show Continue reflecting on Topics as a bright card with Say it and Write it.</Text>
                </View>
                <Switch
                  value={boldCard}
                  onValueChange={setBoldCard}
                  voiceLabel="Bold question card"
                  accessibilityLabel="Bold question card"
                  accessibilityHint="Switches the Topics reflection card between the current style and the bold one"
                />
              </View>
              <View style={{ height: 1, marginLeft: 16, backgroundColor: colors.strokeWeaker }} />
              {/* An experiment: option B for the reflection page, to compare with the current one. */}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingHorizontal: 16, paddingVertical: 12 }}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={[TYPE.rowTitle, { color: colors.textStrong }]}>Big question on reflections</Text>
                  <Text style={[TYPE.bodySmall, { color: colors.textWeak }]}>Show the question large at the top of a reflection, over its artwork.</Text>
                </View>
                <Switch
                  value={heroPage}
                  onValueChange={setHeroPage}
                  voiceLabel="Big question on reflections"
                  accessibilityLabel="Big question on reflections"
                  accessibilityHint="Switches the reflection page between the current question card and the big one"
                />
              </View>
            </View>
          </ScrollView>
        </ResponsiveScreen>
      </View>
    </SafeAreaView>
  );
}
