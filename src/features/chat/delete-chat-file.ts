/**
 * Deleting a photo or file the member sent in a chat (web does the same).
 * The server takes it off the member's own message, deletes the file unless a
 * story still uses it, and deletes the message when nothing is left in it.
 */
import endpoint from '@/api/endpoint';
import type { ConversationMessagePage } from './conversation-pagination';

/** By message when the chat knows it; by conversation from Shared media. */
export function chatFileDeleteUrl(fileId: string, place: { messageId?: string; conversationId?: string }): string {
  if (place.messageId) return endpoint.messageAttachment.replace(':id', place.messageId).replace(':fileId', fileId);
  if (place.conversationId) return endpoint.conversationAttachment.replace(':id', place.conversationId).replace(':fileId', fileId);
  throw new Error('A chat file needs its message or conversation to be deleted');
}

type MessagePages = { pages: ConversationMessagePage[]; pageParams: unknown[] };

/** The cached chat without that file, and without a message left empty by it. */
export function dropFileFromPages<T extends MessagePages | undefined>(data: T, fileId: string): T {
  if (!data) return data;
  const without = (files: unknown) =>
    Array.isArray(files) ? files.filter((file) => (file as { _id?: string })?._id !== fileId) : files;
  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      messages: page.messages.flatMap((message) => {
        const row = message as unknown as Record<string, unknown>;
        const had = [row.attachments, row.attatchments].some(
          (files) => Array.isArray(files) && files.some((file) => (file as { _id?: string })?._id === fileId),
        );
        if (!had) return [message];
        const next = { ...row, attachments: without(row.attachments), attatchments: without(row.attatchments) };
        const left = [next.attachments, next.attatchments].some((files) => Array.isArray(files) && files.length > 0);
        const text = typeof row.text === 'string' ? row.text.trim() : '';
        return left || text ? [next as unknown as typeof message] : [];
      }),
    })),
  } as T;
}
