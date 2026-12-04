import { describe, expect, mock, test } from 'bun:test';

mock.module('@/lib/env', () => ({ API_BASE_URL: 'https://api.example' }));

const { profilePictureFromUpload } = await import('./profile-picture');

describe('a new profile photo', () => {
  test('takes the uploaded file’s name and the server’s /files URL, nothing else from the file', () => {
    const file = { _id: 'file-id', name: 'abc123.jpg', type: 'image/jpeg', user: 'user-id', size: 1200 };
    expect(profilePictureFromUpload(file)).toEqual({
      picture: 'abc123.jpg',
      picture_url: 'https://api.example/files/abc123.jpg',
    });
  });
  test('an unknown response changes nothing (the profile is fetched instead)', () => {
    expect(profilePictureFromUpload(undefined)).toEqual({});
    expect(profilePictureFromUpload({ ok: true })).toEqual({});
  });
});
