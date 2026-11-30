import { describe, expect, test } from 'bun:test';
import { hasStoryContent, isSavedStory, storySaveSignature } from './story-save';

describe('story saving', () => {
  test('anything written or attached can be saved; a title is optional', () => {
    expect(hasStoryContent({ title: '', body: '<p></p>', attachmentIds: [] })).toBe(false);
    expect(hasStoryContent({ title: '  ', body: '<p><br></p>', attachmentIds: [] })).toBe(false);
    expect(hasStoryContent({ title: 'Summer', body: '', attachmentIds: [] })).toBe(true);
    expect(hasStoryContent({ title: '', body: '<p>We went to the lake.</p>', attachmentIds: [] })).toBe(true);
    expect(hasStoryContent({ title: '', body: '', attachmentIds: ['file1'] })).toBe(true);
  });

  test('the editor normalising untouched HTML is not an edit', () => {
    const stored = storySaveSignature({ title: 'Lake', body: '<p>We swam.</p>', attachmentIds: ['a'] });
    expect(storySaveSignature({ title: 'Lake ', body: '<p>We  swam.</p><p></p>', attachmentIds: ['a'] })).toBe(stored);
    expect(storySaveSignature({ title: 'Lake', body: '<p>We swam all day.</p>', attachmentIds: ['a'] })).not.toBe(stored);
    expect(storySaveSignature({ title: 'Lake', body: '<p>We swam.</p>', attachmentIds: ['a', 'b'] })).not.toBe(stored);
  });

  test('only a save with a story id counts as saved', () => {
    expect(isSavedStory({ status: 'empty' })).toBe(false);
    expect(isSavedStory({ status: 'created', id: '' })).toBe(false);
    expect(isSavedStory({ status: 'created', id: 'm1' })).toBe(true);
    expect(isSavedStory({ status: 'unchanged', id: 'm1' })).toBe(true);
  });
});

describe('a one-line note named with its own sentence', () => {
  test('is recognised so it shows once', async () => {
    const { storyBodyRepeatsTitle } = await import('./story-content');
    expect(storyBodyRepeatsTitle('Hello there. Are you listening?', '<p>Hello there. Are you listening?</p>')).toBe(true);
    expect(storyBodyRepeatsTitle('Me & you', '<p>Me &amp; you</p><p></p>')).toBe(true);
    expect(storyBodyRepeatsTitle('Hello there', '<p>Hello there. Are you listening?</p>')).toBe(false);
    expect(storyBodyRepeatsTitle('Quick note', '')).toBe(false);
    expect(storyBodyRepeatsTitle('', '<p>Hi</p>')).toBe(false);
  });
});
