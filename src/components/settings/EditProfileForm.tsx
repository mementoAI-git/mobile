import { useThemeColors } from '@/hooks/use-theme-colors';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { ScrollView, Text, View } from 'react-native';
import { TouchableOpacity } from '@/components/ui/Touchable';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NativeSheetHeader } from '@/components/ui/NativeSheetHeader';
import CalendarDays from 'lucide-react-native/icons/calendar-days';
import { NativeDateSheet } from '@/components/ui/NativeDateSheet';
import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import ChevronUp from 'lucide-react-native/icons/chevron-up';
import { getLocales } from 'expo-localization';
import type { CountryCode } from 'libphonenumber-js';
import { CountryList } from '@/components/ui/CountryList';
import {
  composePhone,
  countryByCode,
  countryCodeFromName,
  formatNational,
  splitPhone,
} from '@/features/account/phone-country';
import { Controller, useForm } from 'react-hook-form';
import * as Haptics from '@/lib/haptics';
import { TextInput } from '@/components/ui';
import { toast } from '@/components/ui/Toast';
import { TYPE } from '@/constants/typography';
import {
  normalizeProfileForm,
  toProfileUpdatePayload,
  type ProfileFormValues,
} from '@/features/account/profile-form';
import { useUpdateProfile } from '@/hooks/mutations/use-profile-mutation';
import { ProfilePhotoPicker, useProfilePhotoPicker } from '@/components/settings/ProfilePhotoPicker';
import { useProfile } from '@/hooks/queries/use-profile';
import { SHEET_GROUP_GAP, SHEET_SECTION_GAP, getSheetActionsBottomPadding } from '@/features/layout/sheet-safe-area';

dayjs.extend(customParseFormat);

/** How the form holds the birthday (profile-form converts it for the API). */
const BIRTHDAY_FORMAT = 'DD/MM/YYYY';
/** Where the picker opens before a birthday is saved. */
const DEFAULT_BIRTHDAY = new Date(1990, 0, 1);

/** The Profile row that opened the sheet; that field starts focused (or its picker open). */
export type EditProfileFocus = 'name' | 'nickname' | 'birthday' | 'phone' | 'country' | 'location';

interface EditProfileFormProps {
  onClose: () => void;
  focus?: EditProfileFocus;
}

/**
 * The Edit profile form, shown as a native sheet (app/settings/edit-profile.tsx): the iOS
 * sheet on iOS, Material's bottom sheet on Android. Close and Save sit in the top bar.
 */
export function EditProfileForm({ onClose, focus }: EditProfileFormProps) {
  const COLORS = useThemeColors();
  const insets = useSafeAreaInsets();
  const { data: profile } = useProfile();
  const updateProfile = useUpdateProfile();
  const photoPicker = useProfilePhotoPicker();
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ProfileFormValues>({
    defaultValues: normalizeProfileForm(profile),
  });

  useEffect(() => {
    reset(normalizeProfileForm(profile));
  }, [profile, reset]);

  // The phone field keeps its own country (the flag) and national digits; they're
  // joined into "+234 803 123 4567" on save. It starts from the saved number, then
  // the saved country, then the device region.
  const initialPhone = useMemo(() => {
    const savedCountry = countryCodeFromName(profile?.country);
    const deviceRegion = countryByCode(getLocales()[0]?.regionCode)?.code;
    const split = splitPhone(profile?.phone_number, savedCountry ?? deviceRegion);
    return { country: split.country ?? savedCountry ?? deviceRegion, national: split.national };
  }, [profile?.country, profile?.phone_number]);
  const [phoneCountry, setPhoneCountry] = useState<CountryCode | undefined>(initialPhone.country);
  const [national, setNational] = useState(initialPhone.national);
  useEffect(() => {
    setPhoneCountry(initialPhone.country);
    setNational(initialPhone.national);
  }, [initialPhone]);

  // Which country list is open: under the Country field or under Phone.
  const [openList, setOpenList] = useState<'birthday' | 'country' | 'phone' | null>(
    focus === 'birthday' || focus === 'country' ? focus : null,
  );
  const toggleList = useCallback((list: 'birthday' | 'country' | 'phone') => {
    Haptics.selectionAsync();
    setOpenList((current) => (current === list ? null : list));
  }, []);

  const changePhoneCountry = useCallback((code: CountryCode) => {
    setPhoneCountry(code);
    setNational((current) => formatNational(code, current.replace(/\D/g, '')));
  }, []);

  const handleNationalChange = useCallback((text: string) => {
    setNational((current) => {
      // A full international number (pasted or typed with +) is kept as written.
      if (text.trim().startsWith('+')) return text;
      let digits = text.replace(/\D/g, '');
      // Backspacing over a formatting space removes the digit before it.
      if (digits === current.replace(/\D/g, '') && text.length < current.length) digits = digits.slice(0, -1);
      return formatNational(phoneCountry, digits);
    });
  }, [phoneCountry]);


  const submit = handleSubmit(async (values) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      await updateProfile.mutateAsync(toProfileUpdatePayload({ ...values, phone: composePhone(phoneCountry, national) }));
    } catch {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      toast('We couldn’t save your changes. Please try again.', 'error');
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    toast('Your profile has been updated.', 'success');
    onClose();
  });
  const submitRef = useRef(submit);
  submitRef.current = submit;
  const submitFromHeader = useCallback(() => {
    void submitRef.current();
  }, []);
  const field = (
    name: keyof ProfileFormValues,
    label: string,
    options?: {
      disabled?: boolean;
      keyboardType?: 'default' | 'email-address' | 'phone-pad';
      rightElement?: React.ReactNode;
      leftElement?: React.ReactNode;
      rules?: Record<string, unknown>;
      autoFocus?: boolean;
    },
  ) => (
    <Controller
      key={name}
      control={control}
      name={name}
      rules={options?.rules}
      render={({ field: { onChange, onBlur, value } }) => (
        <TextInput bordered
          label={label}
          value={value}
          onChangeText={onChange}
          onBlur={onBlur}
          editable={!options?.disabled}
          keyboardType={options?.keyboardType}
          autoCapitalize={name === 'email' ? 'none' : 'words'}
          rightElement={options?.rightElement}
          leftElement={options?.leftElement}
          autoFocus={options?.autoFocus}
          error={errors[name]?.message}
          inputClassName={options?.disabled ? 'text-text-weak' : undefined}
        />
      )}
    />
  );

  // A native form sheet lays out exactly two children: the header (kept as its own native
  // view with collapsable={false}) and the scroll view, which it sizes to the rest of the sheet.
  return (
    <>
      <View collapsable={false} style={{ backgroundColor: COLORS.sheet }}>
        <NativeSheetHeader
          title="Edit profile"
          onClose={onClose}
          closeLabel="Close edit profile"
          onConfirm={submitFromHeader}
          confirmLabel="Save changes"
          confirming={updateProfile.isPending}
        />
      </View>
          <ScrollView
            style={{ flex: 1 }}
            contentInsetAdjustmentBehavior="never"
            automaticallyAdjustKeyboardInsets
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{
              paddingHorizontal: 20,
              paddingTop: SHEET_GROUP_GAP - 16,
              paddingBottom: getSheetActionsBottomPadding(insets.bottom) + SHEET_GROUP_GAP,
              gap: SHEET_SECTION_GAP,
            }}
          >
            {/* Avatar / Profile Photo Section */}
            <View style={{ alignItems: 'center' }}>
              <ProfilePhotoPicker picker={photoPicker} />
              <TouchableOpacity
                onPress={photoPicker.pick}
                activeOpacity={0.7}
                disabled={photoPicker.isUploading}
                style={{ marginTop: 8 }}
              >
                <Text style={{ ...TYPE.bodySmall, color: COLORS.brand }}>
                  {photoPicker.isUploading ? 'Uploading photo...' : 'Change profile photo'}
                </Text>
              </TouchableOpacity>
            </View>

            {field('email', 'Email address', {
              disabled: true,
              keyboardType: 'email-address',
            })}
            {field('nickname', 'Display name (Nickname)', {
              autoFocus: focus === 'nickname',
              rules: { required: 'Display name is required' },
            })}
            {field('firstName', 'First Name', {
              autoFocus: focus === 'name',
              rules: { required: 'First name is required' },
            })}
            {field('lastName', 'Last Name', {
              rules: { required: 'Last name is required' },
            })}
            {/* The system date picker: the iOS date wheel in a system bottom sheet, the date dialog on Android. */}
            <Controller
              control={control}
              name="birthday"
              render={({ field: { onChange, value } }) => {
                const parsed = dayjs(value, BIRTHDAY_FORMAT, true);
                const pickerDate = parsed.isValid() ? parsed.toDate() : DEFAULT_BIRTHDAY;
                const setDate = (date: Date) => onChange(dayjs(date).format(BIRTHDAY_FORMAT));
                return (
                  <View>
                    <TouchableOpacity
                      onPress={() => toggleList('birthday')}
                      activeOpacity={0.8}
                      accessibilityRole="button"
                      accessibilityState={{ expanded: openList === 'birthday' }}
                      accessibilityLabel={parsed.isValid() ? `Birthday, ${parsed.format('D MMMM YYYY')}` : 'Add your birthday'}
                    >
                      <View pointerEvents="none">
                        <TextInput bordered
                          label="Birthday"
                          value={parsed.isValid() ? parsed.format('D MMMM YYYY') : ''}
                          placeholder="Add your birthday"
                          editable={false}
                          rightElement={<CalendarDays size={18} color={COLORS.textBase} />}
                        />
                      </View>
                    </TouchableOpacity>
                    <NativeDateSheet
                      visible={openList === 'birthday'}
                      title="Birthday"
                      value={pickerDate}
                      maximumDate={new Date()}
                      onConfirm={(date) => {
                        setDate(date);
                        setOpenList(null);
                      }}
                      onClose={() => setOpenList(null)}
                    />
                  </View>
                );
              }}
            />
            {/* Country comes first; choosing it also switches the phone number's country. */}
            <Controller
              control={control}
              name="country"
              render={({ field: { onChange, value } }) => {
                const selected = countryByCode(countryCodeFromName(value));
                return (
                  <View>
                    <TouchableOpacity
                      onPress={() => toggleList('country')}
                      activeOpacity={0.8}
                      accessibilityRole="button"
                      accessibilityState={{ expanded: openList === 'country' }}
                      accessibilityLabel={value ? `Country, ${value}` : 'Choose your country'}
                    >
                      <View pointerEvents="none">
                        <TextInput bordered
                          label="Country"
                          value={value}
                          placeholder="Choose your country"
                          editable={false}
                          leftElement={selected ? <Text style={TYPE.bodyLarge}>{selected.flag}</Text> : undefined}
                          rightElement={openList === 'country'
                            ? <ChevronUp size={18} color={COLORS.textBase} />
                            : <ChevronDown size={18} color={COLORS.textBase} />}
                        />
                      </View>
                    </TouchableOpacity>
                    {openList === 'country' ? (
                      <CountryList
                        value={selected?.code}
                        onSelect={(code) => {
                          onChange(countryByCode(code)?.name ?? '');
                          changePhoneCountry(code);
                          setOpenList(null);
                        }}
                      />
                    ) : null}
                  </View>
                );
              }}
            />
            <View>
              <TextInput bordered
                label="Phone"
                value={national}
                onChangeText={handleNationalChange}
                keyboardType="phone-pad"
                autoFocus={focus === 'phone'}
                textContentType="telephoneNumber"
                autoComplete="tel"
                placeholder="Phone number"
                leftElement={(
                  // The flag switches the number's country on its own.
                  <TouchableOpacity
                    onPress={() => toggleList('phone')}
                    activeOpacity={0.7}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: openList === 'phone' }}
                    accessibilityLabel={phoneCountry ? `Phone country, ${countryByCode(phoneCountry)?.name}` : 'Choose phone country'}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, paddingRight: 4 }}
                  >
                    <Text style={TYPE.bodyLarge}>{countryByCode(phoneCountry)?.flag ?? '🌐'}</Text>
                    <Text style={[TYPE.input, { color: COLORS.textStrong }]}>
                      {phoneCountry ? `+${countryByCode(phoneCountry)?.dialCode}` : ''}
                    </Text>
                    {openList === 'phone'
                      ? <ChevronUp size={14} color={COLORS.textBase} />
                      : <ChevronDown size={14} color={COLORS.textBase} />}
                  </TouchableOpacity>
                )}
              />
              {openList === 'phone' ? (
                <CountryList
                  value={phoneCountry}
                  showDialCode
                  onSelect={(code) => {
                    changePhoneCountry(code);
                    setOpenList(null);
                  }}
                />
              ) : null}
            </View>
            {field('location', 'City/Location', { autoFocus: focus === 'location' })}

            {updateProfile.isError && (
              <Text style={[TYPE.bodySmall, { color: COLORS.error }]}>
                We couldn&apos;t save those changes. Please try again.
              </Text>
            )}
          </ScrollView>
    </>
  );
}
