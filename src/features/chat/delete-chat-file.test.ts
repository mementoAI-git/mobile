import { describe, expect, test } from 'bun:test';
import { chatFileDeleteUrl, dropFileFromPages } from './delete-chat-file';

const photo = (id: string) => ({ _id: id, url: `/${id}.jpg`, name: `${id}.jpg` });

describe('deleting a chat file', () => {
  test('uses the message when known, else the conversation', () => {
    expect(chatFileDeleteUrl('f1', { messageId: 'm1' })).toBe('/ai/prompt/messages/m1/attachments/f1');
    expect(chatFileDeleteUrl('f1', { conversationId: 'c1' })).toBe('/ai/conversation/c1/attachments/f1');
    expect(() => chatFileDeleteUrl('f1', {})).toThrow();
  });

  test('drops the file, and a message left with nothing in it', () => {
    const data = {
      pageParams: [''],
      pages: [{
        messages: [
          { _id: 'm1', role: 'user', text: 'Look', attachments: [photo('a'), photo('b')] },
          { _id: 'm2', role: 'user', text: '', attachments: [photo('c')] },
        ],
      }],
    } as never;
    const withoutA = dropFileFromPages(data, 'a') as any;
    expect(withoutA.pages[0].messages[0].attachments).toEqual([photo('b')]);
    const withoutC = dropFileFromPages(data, 'c') as any;
    expect(withoutC.pages[0].messages.map((m: any) => m._id)).toEqual(['m1']);
    expect(dropFileFromPages(undefined, 'a')).toBeUndefined();
  });
});
