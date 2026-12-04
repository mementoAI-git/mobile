import React, { useCallback, useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { ScrollView } from 'react-native-gesture-handler';
import * as Haptics from '@/lib/haptics';
import Check from 'lucide-react-native/icons/check';
import Search from 'lucide-react-native/icons/search';
import type { CountryCode } from 'libphonenumber-js';
import { TouchableOpacity } from '@/components/ui/Touchable';
import { TextInput } from '@/components/ui/TextInput';
import { TYPE } from '@/constants/typography';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { COUNTRY_OPTIONS, type CountryOption } from '@/features/account/phone-country';

interface CountryListProps {
  value?: CountryCode;
  onSelect: (code: CountryCode) => void;
  /** Show each country's dial code (the phone field's list). */
  showDialCode?: boolean;
}

/** Search box over every country, opened under the field that chose it. Selected country is ticked. */
export function CountryList({ value, onSelect, showDialCode = false }: CountryListProps) {
  const colors = useThemeColors();
  const [query, setQuery] = useState('');
  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase().replace(/^\+/, '');
    if (!needle) return COUNTRY_OPTIONS;
    return COUNTRY_OPTIONS.filter((country) =>
      country.name.toLowerCase().includes(needle)
      || country.code.toLowerCase() === needle
      || country.dialCode.startsWith(needle));
  }, [query]);

  return (
    <View style={{ marginTop: 8, borderRadius: 12, borderWidth: 1, borderColor: colors.strokeWeak, backgroundColor: colors.fillWeaker, overflow: 'hidden' }}>
      <View style={{ padding: 8 }}>
        <TextInput
          size="compact"
          value={query}
          onChangeText={setQuery}
          placeholder={showDialCode ? 'Search countries or codes' : 'Search countries'}
          autoCorrect={false}
          autoComplete="off"
          textContentType="none"
          leftElement={<Search size={16} color={colors.textWeak} />}
          accessibilityLabel="Search countries"
          autoFocus
        />
      </View>
      <ScrollView style={{ maxHeight: 264 }} keyboardShouldPersistTaps="handled" nestedScrollEnabled>
        {matches.length ? matches.map((country) => (
          <CountryRow
            key={country.code}
            country={country}
            selected={country.code === value}
            showDialCode={showDialCode}
            onSelect={onSelect}
          />
        )) : (
          <Text style={[TYPE.bodySmall, { color: colors.textWeak, paddingHorizontal: 16, paddingVertical: 14 }]}>
            No country matches “{query.trim()}”.
          </Text>
        )}
      </ScrollView>
    </View>
  );
}

const CountryRow = React.memo(function CountryRow({
  country,
  selected,
  showDialCode,
  onSelect,
}: {
  country: CountryOption;
  selected: boolean;
  showDialCode: boolean;
  onSelect: (code: CountryCode) => void;
}) {
  const colors = useThemeColors();
  const handlePress = useCallback(() => {
    Haptics.selectionAsync();
    onSelect(country.code);
  }, [country.code, onSelect]);
  return (
    <TouchableOpacity
      onPress={handlePress}
      activeOpacity={0.6}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={showDialCode ? `${country.name}, plus ${country.dialCode}` : country.name}
      style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16 }}
    >
      <Text style={TYPE.bodyLarge}>{country.flag}</Text>
      <Text numberOfLines={1} style={[TYPE.body, { flex: 1, color: colors.textStrong }]}>{country.name}</Text>
      {showDialCode ? <Text style={[TYPE.body, { color: colors.textWeak }]}>+{country.dialCode}</Text> : null}
      {selected ? <Check size={18} color={colors.brand} strokeWidth={2} /> : null}
    </TouchableOpacity>
  );
});
