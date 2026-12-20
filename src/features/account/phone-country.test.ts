import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import {
  COUNTRY_OPTIONS,
  composePhone,
  countryByCode,
  countryCodeFromName,
  formatNational,
  splitPhone,
} from './phone-country';

describe('phone and country helpers', () => {
  test('lists countries A to Z with flag and dial code', () => {
    expect(COUNTRY_OPTIONS.length).toBeGreaterThan(200);
    const names = COUNTRY_OPTIONS.map((c) => c.name);
    expect([...names].sort((a, b) => a.localeCompare(b))).toEqual(names);
    expect(countryByCode('ng')).toMatchObject({ name: 'Nigeria', dialCode: '234', flag: '🇳🇬' });
  });

  test('matches saved country names back to codes', () => {
    expect(countryCodeFromName('Nigeria')).toBe('NG');
    expect(countryCodeFromName(' united kingdom ')).toBe('GB');
    expect(countryCodeFromName('NG')).toBe('NG');
    expect(countryCodeFromName('Atlantis')).toBeUndefined();
    expect(countryCodeFromName('')).toBeUndefined();
  });

  test('splits a saved international number into country and national part', () => {
    expect(splitPhone('+234 803 123 4567')).toEqual({ country: 'NG', national: '0803 123 4567' });
    expect(splitPhone('', 'GB')).toEqual({ country: 'GB', national: '' });
    expect(splitPhone('08031234567', 'NG')).toEqual({ country: 'NG', national: '0803 123 4567' });
  });

  test('formats while typing and saves in international form', () => {
    expect(formatNational('NG', '08031234567')).toBe('0803 123 4567');
    expect(composePhone('NG', '0803 123 4567')).toBe('+234 803 123 4567');
    expect(composePhone('GB', '07911 123456')).toBe('+44 7911 123456');
    expect(composePhone('NG', '')).toBe('');
  });

  test('a saved number that matches no country is shown as saved, not emptied', () => {
    expect(splitPhone('+1234567890', 'NG')).toEqual({ country: 'NG', national: '+1234567890' });
    expect(composePhone('NG', '+1234567890')).toBe('+1 234567890');
  });

  test('switching country keeps the typed digits under the new dial code', () => {
    expect(composePhone('GB', '8031234567').startsWith('+44')).toBe(true);
  });
});

describe('edit profile sheet', () => {
  const sheet = readFileSync('src/components/settings/EditProfileForm.tsx', 'utf8');
  test('asks for country before phone, with country lists for both', () => {
    expect(sheet.indexOf('label="Country"')).toBeGreaterThan(-1);
    expect(sheet.indexOf('label="Country"')).toBeLessThan(sheet.indexOf('label="Phone"'));
    expect(sheet.match(/<CountryList/g)).toHaveLength(2);
    expect(sheet).toContain('changePhoneCountry(code)');
    expect(sheet).toContain('composePhone(phoneCountry, national)');
  });
});
