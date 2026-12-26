import { countries, getEmojiFlag, type TCountryCode } from 'countries-list';
import {
  AsYouType,
  getCountries,
  getCountryCallingCode,
  parsePhoneNumberFromString,
  type CountryCode,
} from 'libphonenumber-js';

export interface CountryOption {
  /** ISO 3166-1 alpha-2, e.g. "NG". */
  code: CountryCode;
  name: string;
  flag: string;
  /** Without the plus, e.g. "234". */
  dialCode: string;
}

/** Every country that has a phone numbering plan, A to Z by name. */
export const COUNTRY_OPTIONS: readonly CountryOption[] = getCountries()
  .filter((code) => code in countries)
  .map((code) => ({
    code,
    name: countries[code as TCountryCode].name,
    flag: getEmojiFlag(code as TCountryCode),
    dialCode: getCountryCallingCode(code),
  }))
  .sort((a, b) => a.name.localeCompare(b.name));

const BY_CODE = new Map(COUNTRY_OPTIONS.map((option) => [option.code, option]));

export function countryByCode(code?: string | null): CountryOption | undefined {
  return code ? BY_CODE.get(code.toUpperCase() as CountryCode) : undefined;
}

/** The profile stores the country as its name; match it back to a code (also accepts a code or native name). */
export function countryCodeFromName(name?: string | null): CountryCode | undefined {
  const needle = name?.trim().toLowerCase();
  if (!needle) return undefined;
  const byCode = countryByCode(needle);
  if (byCode) return byCode.code;
  const match = COUNTRY_OPTIONS.find((option) => {
    const data = countries[option.code as TCountryCode];
    return option.name.toLowerCase() === needle || data.native.toLowerCase() === needle;
  });
  return match?.code;
}

/** Split a saved number ("+234 803 123 4567") into its country and the national part to show in the field. */
export function splitPhone(stored: string | null | undefined, fallback?: CountryCode): {
  country?: CountryCode;
  national: string;
} {
  const value = stored?.trim() ?? '';
  if (!value) return { country: fallback, national: '' };
  const parsed = parsePhoneNumberFromString(value, fallback);
  if (parsed?.country) return { country: parsed.country, national: parsed.formatNational() };
  // A number we can't place is shown exactly as saved, so it can still be seen and edited.
  return { country: fallback, national: value };
}

/** Format the national part as it's typed, for the chosen country. */
export function formatNational(country: CountryCode | undefined, digits: string): string {
  if (!digits) return '';
  return country ? new AsYouType(country).input(digits) : digits;
}

/** Combine the country and national part into the saved international form, e.g. "+234 803 123 4567". */
export function composePhone(country: CountryCode | undefined, national: string): string {
  const digits = national.replace(/\D/g, '');
  if (!digits) return '';
  // Typed or saved with its own +code: that code wins over the picked country.
  if (national.trim().startsWith('+')) {
    return parsePhoneNumberFromString(national.trim())?.formatInternational() ?? national.trim();
  }
  if (!country) return national.trim();
  const parsed = parsePhoneNumberFromString(digits, country);
  if (parsed) return parsed.formatInternational();
  return `+${getCountryCallingCode(country)} ${digits}`;
}
