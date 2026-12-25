import { withPressableBrandSurface } from '@/features/appearance/brand-button-surface';
import { useResolvedAppearance, useThemeColors } from '@/hooks/use-theme-colors';
import React from 'react';
import { Pressable, Text, ActivityIndicator, View, Platform, StyleSheet, type StyleProp, type ViewStyle, type PressableProps } from 'react-native';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from '@/lib/haptics';
import { cn } from '@/lib/utils';
import { BRAND_BUTTON_GRADIENT, GLASS_BUTTON_HIGHLIGHT } from '@/constants/tokens';
import { TYPE } from '@/constants/typography';
import { minTouchTarget, mvs, responsiveSpace } from '@/constants/responsive';
import { useVoicePressTarget } from '@/features/voice-control/hooks';
import { voiceLabelFor } from '@/features/voice-control/label';

type Variant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'destructive' | 'black' | 'active';
type Size = 'xs' | 'sm' | 'md' | 'lg' | 'menu' | 'menu-settings';

interface ButtonProps {
  onPress?: () => void;
  disabled?: boolean;
  loading?: boolean;
  variant?: Variant;
  size?: Size;
  rounded?: 'default' | 'full' | 'xl' | 'lg' | '2xl';
  className?: string;
  style?: StyleProp<ViewStyle>;
  hitSlop?: PressableProps['hitSlop'];
  textClassName?: string;
  children: React.ReactNode;
  fullWidth?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  iconOnly?: boolean;
  accessibilityLabel?: string;
  /**
   * What the host says to press this by voice ("tap Save"). Defaults to the
   * accessibility label or the button text; false keeps voice away from it.
   */
  voiceLabel?: string | false;
}

// Mirrors web button.tsx variants exactly
const variantStyles: Record<Variant, { container: string; text: string }> = {
  primary: {
    container: 'bg-brand shadow-btn',
    text: 'text-white',
  },
  secondary: {
    container: 'bg-fill-weak',
    text: 'text-text-strong',
  },
  outline: {
    container: 'border border-stroke-weak bg-fill-weaker',
    text: 'text-text-strong',
  },
  ghost: {
    container: 'bg-transparent',
    text: 'text-text-base',
  },
  destructive: {
    container: 'bg-danger-fill',
    text: 'text-white',
  },
  black: {
    container: 'bg-black',
    text: 'text-white',
  },
  // Neutral prominent: ink in the light themes, white in the dark ones.
  active: {
    container: 'bg-active-fill',
    text: 'text-active-text',
  },
};

const sizeMetrics: Record<
  Size,
  {
    minHeight: number;
    height?: number;
    paddingVertical?: number;
    paddingHorizontal: number;
    gap: number;
    hitSlop?: { top: number; bottom: number; left: number; right: number };
  }
> = {
  menu: {
    minHeight: 48,
    height: 48,
    paddingVertical: 0,
    paddingHorizontal: 12,
    gap: 8,
  },
  'menu-settings': {
    minHeight: 48,
    height: 48,
    paddingVertical: 0,
    paddingHorizontal: responsiveSpace(24),
    gap: 8,
  },
  xs: {
    minHeight: mvs(24, 0.25),
    paddingHorizontal: responsiveSpace(10),
    gap: responsiveSpace(4),
    hitSlop: {
      top: Math.max(0, Math.round((44 - mvs(24, 0.25)) / 2)),
      bottom: Math.max(0, Math.round((44 - mvs(24, 0.25)) / 2)),
      left: Math.max(0, Math.round((44 - responsiveSpace(10) * 2) / 2)),
      right: Math.max(0, Math.round((44 - responsiveSpace(10) * 2) / 2)),
    },
  },
  sm: {
    minHeight: mvs(32, 0.25),
    paddingHorizontal: responsiveSpace(12),
    gap: responsiveSpace(4),
    hitSlop: {
      top: Math.max(0, Math.round((44 - mvs(32, 0.25)) / 2)),
      bottom: Math.max(0, Math.round((44 - mvs(32, 0.25)) / 2)),
      left: Math.max(0, Math.round((44 - responsiveSpace(12) * 2) / 2)),
      right: Math.max(0, Math.round((44 - responsiveSpace(12) * 2) / 2)),
    },
  },
  md: {
    minHeight: minTouchTarget(40),
    paddingHorizontal: responsiveSpace(16),
    gap: responsiveSpace(6),
  },
  lg: {
    minHeight: minTouchTarget(56),
    paddingHorizontal: responsiveSpace(24),
    gap: responsiveSpace(8),
  },
};

/**
 * iOS 26: buttons sit on Apple's Liquid Glass (rim light, refraction, press response),
 * like the SwiftUI controls. Primary is brand-tinted glass, destructive error-tinted,
 * black ink-tinted; secondary and outline are clear glass. Ghost stays transparent (rows
 * and links). Other platforms keep the flat fills below.
 */
const USE_LIQUID_GLASS = Platform.OS === 'ios' && (() => {
  try { return isLiquidGlassAvailable(); } catch { return false; }
})();
const GLASS_VARIANTS: Partial<Record<Variant, 'brand' | 'error' | 'ink' | 'active' | 'clear'>> = {
  primary: 'brand',
  destructive: 'error',
  black: 'ink',
  active: 'active',
  secondary: 'clear',
  outline: 'clear',
};
const ROUNDED_RADIUS: Record<NonNullable<ButtonProps['rounded']>, number> = {
  default: 10, lg: 8, xl: 12, '2xl': 16, full: 999,
};

// Resolve NativeWind classes on the primitive after Reanimated forwards props.
// Styling the animated wrapper can drop the native button surface styles.
const StyledPressable = React.forwardRef<
  React.ElementRef<typeof Pressable>,
  React.ComponentProps<typeof Pressable>
>((props, ref) => <Pressable {...props} ref={ref} style={withPressableBrandSurface(props.style, props.className)} />);
StyledPressable.displayName = 'StyledPressable';

const AnimatedPressable = Animated.createAnimatedComponent(StyledPressable);

export function Button({
  onPress,
  disabled,
  loading,
  variant = 'primary',
  size = 'md',
  rounded = 'default',
  className,
  style,
  hitSlop,
  textClassName,
  children,
  fullWidth = false,
  leftIcon,
  rightIcon,
  iconOnly = false,
  accessibilityLabel,
  voiceLabel,
}: ButtonProps) {
  const COLORS = useThemeColors();
  // Glass follows the app's appearance, not the phone's.
  const glassScheme = useResolvedAppearance() === 'light' ? 'light' : 'dark';
  const isDisabled = disabled || loading;
  useVoicePressTarget(voiceLabelFor(voiceLabel, accessibilityLabel, children), onPress, !isDisabled);
  const v = variantStyles[variant];
  const s = sizeMetrics[size];
  // Clear glass casts a heavy shadow on the light themes, so secondary and outline
  // buttons are flat there; tinted glass and the dark themes keep Liquid Glass.
  const clearOnLight = glassScheme === 'light' && GLASS_VARIANTS[variant] === 'clear';
  const glass = USE_LIQUID_GLASS && !clearOnLight ? GLASS_VARIANTS[variant] : undefined;
  const glassTint = glass === 'brand' ? COLORS.brand : glass === 'error' ? COLORS.error : glass === 'ink' ? 'black' : glass === 'active' ? COLORS.activeFill : undefined;
  // The glass follows the button's corners, including a radius passed in `style`.
  const glassRadius = (StyleSheet.flatten(style)?.borderRadius as number | undefined) ?? ROUNDED_RADIUS[rounded];

  const scale = useSharedValue(1);
  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePress = () => {
    if (!isDisabled && onPress) {
      Haptics.selectionAsync();
      onPress();
    }
  };

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={handlePress}
      disabled={isDisabled}
      hitSlop={hitSlop ?? s.hitSlop}
      onPressIn={() => {
        scale.value = withTiming(0.97, { duration: 100 });
      }}
      onPressOut={() => {
        scale.value = withTiming(1, { duration: 150 });
      }}
      android_ripple={
        Platform.OS === 'android'
          ? { color: COLORS.brandTint, borderless: false, radius: -1 }
          : undefined
      }
      style={[
        animStyle,
        {
          minHeight: s.minHeight,
          height: s.height,
          paddingVertical: s.paddingVertical,
          paddingHorizontal: iconOnly ? 0 : s.paddingHorizontal,
          gap: s.gap,
        },
        // Where clear glass was dropped: a solid surface with a hairline edge, like the round buttons.
        USE_LIQUID_GLASS && clearOnLight && { backgroundColor: COLORS.popover, borderWidth: StyleSheet.hairlineWidth, borderColor: COLORS.strokeWeak },
        style,
      ]}
      className={cn(
        'flex-row items-center justify-center',
        // On glass the fill and border come from the glass itself.
        glass ? 'bg-transparent' : USE_LIQUID_GLASS && clearOnLight ? '' : v.container,
        rounded === 'default'
          ? 'rounded-[10px]'
          : rounded === 'xl'
          ? 'rounded-xl'
          : rounded === '2xl'
            ? 'rounded-2xl'
            : rounded === 'lg'
              ? 'rounded-lg'
              : 'rounded-full',
        fullWidth && 'w-full',
        isDisabled && 'opacity-50',
        className,
      )}
    >
      {glass && (
        // Touch-transparent: the glass is the surface and the Pressable keeps the taps. An
        // interactive UIKit glass view swallows them (tested: buttons stop responding).
        <GlassView
          pointerEvents="none"
          glassEffectStyle="regular"
          colorScheme={glassScheme}
          tintColor={glassTint}
          style={[StyleSheet.absoluteFill, { borderRadius: glassRadius }]}
        />
      )}
      {glass === 'brand' && (
        // The brand button's soft top highlight (web's gradient), laid over the tinted glass.
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { borderRadius: glassRadius, overflow: 'hidden', experimental_backgroundImage: BRAND_BUTTON_GRADIENT }]}
        />
      )}
      {glass === 'clear' && (
        // Clear glass on a flat surface has nothing to refract and reads as a plain disc: a
        // hairline rim and a faint top sheen give it the glass edge.
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, {
            borderRadius: glassRadius,
            overflow: 'hidden',
            borderWidth: StyleSheet.hairlineWidth * 2,
            borderColor: COLORS.strokeWeak,
            experimental_backgroundImage: GLASS_BUTTON_HIGHLIGHT,
          }]}
        />
      )}
      {loading ? (
        <ActivityIndicator
          size="small"
          color={variant === 'primary' || variant === 'destructive' ? COLORS.textInverse : COLORS.brand}
        />
      ) : (
        <>
          {leftIcon && <View>{leftIcon}</View>}
          {iconOnly ? children : (
            <Text
              numberOfLines={1}
              maxFontSizeMultiplier={1.4}
              className={cn(v.text, textClassName)}
              style={size === 'lg' ? TYPE.button : TYPE.buttonSmall}
            >
              {children}
            </Text>
          )}
          {rightIcon && <View>{rightIcon}</View>}
        </>
      )}
    </AnimatedPressable>
  );
}
