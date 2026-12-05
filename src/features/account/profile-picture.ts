import { resolveFileUrl } from './profile-form';

/**
 * The new picture from POST /users/upload-picture, whose `data` is the uploaded file's
 * record (`name` is the stored file name). The URL follows the server's `picture_url`:
 * `<API>/files/<name>`, or the value itself when it is already a full URL.
 */
export function profilePictureFromUpload(data: unknown): { picture?: string; picture_url?: string } {
  const record = data && typeof data === 'object' ? (data as Record<string, unknown>) : null;
  const name = typeof data === 'string'
    ? data
    : typeof record?.name === 'string' ? record.name : typeof record?.picture === 'string' ? record.picture : undefined;
  if (!name) return {};
  return { picture: name, picture_url: resolveFileUrl(name) ?? undefined };
}
