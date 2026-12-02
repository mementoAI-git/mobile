// @ts-nocheck
import { describe, expect, test } from 'bun:test';
import {
  normalizeAboutMe,
  normalizeProfileForm,
  toAboutMeUpdatePayload,
  toProfileUpdatePayload,
} from './profile-form';

describe('edit profile form', () => {
  test('edits the same biography shown by the account About me card', () => {
    const profile = { context: { self_description: 'Older profile introduction' } } as any;
    expect(normalizeAboutMe(profile, 'Current introduction')).toBe('Current introduction');
    expect(normalizeAboutMe(profile, '')).toBe('');
    expect(normalizeAboutMe(profile, undefined)).toBe('Older profile introduction');
  });

  test('saves About me on its own without touching profile fields', () => {
    expect(toAboutMeUpdatePayload(' A lifelong learner ', { goals: 'x' })).toEqual({
      context: { goals: 'x', self_description: 'A lifelong learner' },
    });
  });

  test('keeps About me out of the Edit profile sheet', async () => {
    const editSheet = await Bun.file(
      new URL('../../components/settings/EditProfileForm.tsx', import.meta.url),
    ).text();
    expect(editSheet).not.toContain("'About me'");
    expect(editSheet).not.toContain('self_description');
  });
  test('normalizes profile values and dates for display', () => {
    expect(normalizeProfileForm({
      email: 'wisdom@example.com',
      nickname: 'Groot',
      first_name: 'Wisdom',
      last_name: 'Augustine',
      dob: '1954-10-28T00:00:00.000Z',
      phone_number: '+234 894 284 0001',
      country: 'Nigeria',
      location: 'Lagos',
    })).toEqual({
      email: 'wisdom@example.com',
      nickname: 'Groot',
      firstName: 'Wisdom',
      lastName: 'Augustine',
      birthday: '28/10/1954',
      phone: '+234 894 284 0001',
      country: 'Nigeria',
      location: 'Lagos',
    });
  });

  test('trims editable fields and converts birthday for the API', () => {
    expect(toProfileUpdatePayload({
      email: 'wisdom@example.com',
      nickname: ' Groot ',
      firstName: ' Wisdom ',
      lastName: ' Augustine ',
      birthday: '28/10/1954',
      phone: ' +234 894 284 0001 ',
      country: ' Nigeria ',
      location: ' Lagos ',
    })).toEqual({
      nickname: 'Groot',
      first_name: 'Wisdom',
      last_name: 'Augustine',
      dob: '1954-10-28',
      phone_number: '+234 894 284 0001',
      country: 'Nigeria',
      location: 'Lagos',
    });
  });

  test('leaves out an empty birthday, which the API would reject', () => {
    const payload = toProfileUpdatePayload({
      email: '', nickname: 'Groot', firstName: '', lastName: '', birthday: '', phone: '', country: '', location: '',
    });
    expect(payload).not.toHaveProperty('dob');
  });

  test('edit profile is no longer in the shared sheet manager', async () => {
    const manager = await Bun.file(
      new URL('../../components/sheets/SheetManager.tsx', import.meta.url),
    ).text();
    const store = await Bun.file(
      new URL('../../store/ui.store.ts', import.meta.url),
    ).text();

    // Edit profile left the app sheet manager for a native sheet route.
    expect(store).not.toContain("'edit-profile'");
    expect(manager).not.toContain('EditProfileSheet');
  });

  test('supports avatar picking and upload in the edit profile sheet', async () => {
    const editSheet = await Bun.file(
      new URL('../../components/settings/EditProfileForm.tsx', import.meta.url),
    ).text();
    const mutation = await Bun.file(
      new URL('../../hooks/mutations/use-profile-mutation.ts', import.meta.url),
    ).text();

    const picker = await Bun.file(
      new URL('../../components/settings/ProfilePhotoPicker.tsx', import.meta.url),
    ).text();
    expect(editSheet).toContain('<ProfilePhotoPicker');
    expect(picker).toContain('useUploadProfilePicture');
    expect(picker).toContain('ImagePicker.launchImageLibraryAsync');
    expect(mutation).toContain('export function useUploadProfilePicture');
    expect(mutation).toContain('endpoint.uploadPicture');
  });

  test('resolves relative picture keys to full backend file URLs', async () => {
    const { resolveFileUrl, getProfileAvatarUrl } = await import('./profile-form');

    expect(resolveFileUrl(null)).toBeNull();
    expect(resolveFileUrl(undefined)).toBeNull();
    expect(resolveFileUrl('https://example.com/avatar.jpg')).toBe('https://example.com/avatar.jpg');
    expect(resolveFileUrl('file:///var/tmp/avatar.jpg')).toBe('file:///var/tmp/avatar.jpg');
    expect(resolveFileUrl('avatar_123.jpg')).toContain('/files/avatar_123.jpg');

    expect(getProfileAvatarUrl({ picture: 'profile_pic.jpg' })).toContain('/files/profile_pic.jpg');
    expect(getProfileAvatarUrl({ picture_url: 'https://cdn.example.com/p.jpg' })).toBe('https://cdn.example.com/p.jpg');
  });
});
