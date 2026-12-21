import React from 'react';
import { Text, type StyleProp, type TextStyle } from 'react-native';
import { TYPE } from '@/constants/typography';
import { useThemeColors } from '@/hooks/use-theme-colors';

/**
 * Memento's name, drawn the same way everywhere (web: components/wordmark.tsx): lowercase,
 * with a dot in the brand orange. `children` follow on the same line, as in "memento. pro".
 */
export function Logo({ size = 'md', style, children }: {
  size?: 'sm' | 'md';
  style?: StyleProp<TextStyle>;
  children?: React.ReactNode;
}) {
  const colors = useThemeColors();
  return (
    <Text
      accessibilityLabel={children ? undefined : 'Memento'}
      numberOfLines={1}
      adjustsFontSizeToFit
      style={[size === 'md' ? TYPE.wordmark : TYPE.wordmarkSmall, { color: colors.textStrong }, style]}
    >
      memento<Text style={{ color: colors.brand }}>.</Text>
      {children}
    </Text>
  );
}
