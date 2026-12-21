import { useThemeColors } from '@/hooks/use-theme-colors';
import React, { useCallback } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import { FrostedHeaderBackdrop } from './FrostedHeaderBackdrop';
import { GlassIconButton } from './GlassIconButton';
import { ToolbarTextButton } from './ToolbarTextButton';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TouchableOpacity } from '@/components/ui/Touchable';
import Animated from 'react-native-reanimated';
import Menu from 'lucide-react-native/icons/menu';
import Search from 'lucide-react-native/icons/search';
import { Avatar } from './Avatar';
import { useRouter } from 'expo-router';
import { useUserStore, useUiStore } from '@/store';
import { useProfile } from '@/hooks/queries/use-profile';
import { TYPE } from '@/constants/typography';
import { iconSize, responsiveSpace } from '@/constants/responsive';
import { SCREEN_HEADER_ROW, SCREEN_HEADER_TITLE_GAP } from './screen-header-layout';
import * as Haptics from '@/lib/haptics';
import { ZapIconWarm } from './icons/CapsuleStatIcons';

interface DashboardHeaderProps {
  title: string;
  showStreak?: boolean;
  showSearch?: boolean;
  rightElement?: React.ReactNode;
  /** Optional override — if not provided, DashboardHeader opens the streak sheet itself. */
  onStreakPress?: () => void;
  /** Optional override — if not provided, DashboardHeader opens the search-memory sheet itself. */
  onSearchPress?: () => void;
  /** Float over the screen content with a frosted fade behind it. */
  floating?: boolean;
  onLayout?: (event: LayoutChangeEvent) => void;
}

/** The round menu button that leads every main page header. */
export function HeaderMenuButton(_props: { blur?: boolean }) {
  const COLORS = useThemeColors();
  const openMenu = useUiStore((s) => s.openMenu);
  // iOS 26: a Liquid Glass toolbar button; the round blurred button elsewhere.
  return (
    <GlassIconButton
      symbol="line.3.horizontal"
      fallbackIcon={<Menu size={iconSize(20)} color={COLORS.textStrong} strokeWidth={1.8} />}
      onPress={openMenu}
      accessibilityLabel="Open app menu"
    />
  );
}

export function DashboardHeader({
  title,
  // Off for now: the streak lives on Overview, under the greeting.
  showStreak = false,
  showSearch = true,
  rightElement,
  onStreakPress,
  onSearchPress,
  floating = false,
  onLayout,
}: DashboardHeaderProps) {
  const COLORS = useThemeColors();
  const insets = useSafeAreaInsets();
  const user = useUserStore((s) => s.user);
  const { data: profile } = useProfile();
  const activeUser = profile || user;
  const openSheet = useUiStore((s) => s.openSheet);
  const router = useRouter();
  const streakCount = Number(activeUser?.streak) || 0;

  // The glass buttons fire their own haptic.
  const handleStreakPress = useCallback(() => {
    if (onStreakPress) {
      onStreakPress();
    } else {
      openSheet('streak');
    }
  }, [onStreakPress, openSheet]);

  const handleSearchPress = useCallback(() => {
    if (onSearchPress) {
      onSearchPress();
    } else {
      openSheet('search-memory');
    }
  }, [onSearchPress, openSheet]);

  const handleAccountPress = useCallback(() => {
    Haptics.selectionAsync();
    router.push('/account');
  }, [router]);

  return (
    <View
      onLayout={onLayout}
      className={floating ? undefined : 'relative overflow-hidden'}
      // Absolute views ignore the safe-area padding, so pin it below the status bar.
      style={floating ? { position: 'absolute', top: insets.top, left: 0, right: 0, zIndex: 10 } : { backgroundColor: COLORS.background }}
    >
      {floating && <FrostedHeaderBackdrop />}
      <View style={SCREEN_HEADER_ROW}>
        <View className="flex-1 flex-row items-center" style={{ gap: SCREEN_HEADER_TITLE_GAP, marginRight: responsiveSpace(8) }}>
          <HeaderMenuButton blur={floating} />
          <Animated.Text
            className="text-text-strong flex-shrink"
            style={TYPE.dashboardTitle}
          >
            {title}
          </Animated.Text>
        </View>
        <View className="flex-row items-center" style={{ gap: responsiveSpace(8) }}>
          {rightElement}
          {showSearch && (
            <GlassIconButton
              symbol="magnifyingglass"
              fallbackIcon={<Search size={iconSize(19)} color={COLORS.textStrong} strokeWidth={2} />}
              onPress={handleSearchPress}
              accessibilityLabel="Search memories"
            />
          )}
          {showStreak && (
            <ToolbarTextButton
              label={String(streakCount)}
              symbol="bolt.fill"
              symbolColor={COLORS.brand}
              fallbackIcon={<ZapIconWarm size={iconSize(20)} />}
              onPress={handleStreakPress}
              accessibilityLabel={`Current streak: ${streakCount} ${streakCount === 1 ? 'day' : 'days'}`}
            />
          )}
          <TouchableOpacity
            onPress={handleAccountPress}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Open account"
            // 44px tap target around a 40px avatar circle.
            style={{ width: 44, height: 44, minHeight: 44, flexShrink: 0, alignItems: 'center', justifyContent: 'center' }}
          >
            <View style={{ width: 40, height: 40, borderRadius: 20, overflow: 'hidden', borderWidth: 1, borderColor: COLORS.fillWeak }}>
              <Avatar
                uri={activeUser?.picture_url || activeUser?.picture}
                userId={activeUser?._id}
                seed={activeUser?.email}
                name={activeUser?.fullname || activeUser?.first_name || activeUser?.email}
                size="md"
                className="h-full w-full rounded-full border-0"
              />
            </View>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}
