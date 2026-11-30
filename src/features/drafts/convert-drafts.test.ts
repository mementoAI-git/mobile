import { describe, expect, test } from 'bun:test';
import { convertDraftsToStories, DRAFT_KEYS, mergeDrafts, type ConvertDraftsDeps, type LegacyDraft } from './convert-drafts';

const EMAIL = 'a@b.c';

function setup(store: Record<string, unknown>, cloud: LegacyDraft[] = [], overrides: Partial<ConvertDraftsDeps> = {}) {
  const items = new Map(Object.entries(store).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)]));
  const calls = { created: [] as any[], updated: [] as [string, any][], deleted: [] as string[], uploaded: [] as string[] };
  const deps: ConvertDraftsDeps = {
    getItem: async (key) => items.get(key) ?? null,
    setItem: async (key, value) => { items.set(key, value); },
    removeItem: async (key) => { items.delete(key); },
    isOnline: async () => true,
    listCloudDrafts: async () => cloud,
    createStory: async (payload) => { calls.created.push(payload); },
    updateStory: async (id, payload) => { calls.updated.push([id, payload]); },
    deleteStory: async (id) => { calls.deleted.push(id); },
    uploadFile: async (attachment) => { calls.uploaded.push(attachment.uri); return `up:${attachment.name}`; },
    ...overrides,
  };
  return { deps, items, calls };
}

describe('drafts become private stories, once', () => {
  test('device drafts are created, server drafts are saved in place, empty ones dropped', async () => {
    const { deps, items, calls } = setup({
      [DRAFT_KEYS.drafts(EMAIL)]: [
        { id: 'draft_1', title: 'Lake', body: '<p>We swam.</p>', updatedAt: 1, attachments: [{ uri: 'file:///x.jpg', name: 'x.jpg', mimeType: 'image/jpeg' }] },
        { id: 'draft_empty', title: '', body: '<p></p>', updatedAt: 2 },
      ],
    }, [
      { id: 'srv1', title: 'Garden', body: '<p>Roses</p>', updatedAt: 3, attachments: [{ fileId: 'f9', uri: 'u', name: 'n', mimeType: 'image/jpeg' }] },
      { id: 'srv_empty', title: '', body: '', updatedAt: 4 },
    ]);
    expect(await convertDraftsToStories(EMAIL, deps)).toEqual({ status: 'done', converted: 2 });
    expect(calls.created).toHaveLength(1);
    expect(calls.created[0]).toMatchObject({ title: 'Lake', status: 'save', visibility: 'private', attachments: ['up:x.jpg'] });
    expect(calls.updated).toEqual([['srv1', expect.objectContaining({ title: 'Garden', status: 'save', visibility: 'private', attachments: ['f9'] })]]);
    expect(calls.deleted).toEqual(['srv_empty']);
    expect(items.has(DRAFT_KEYS.drafts(EMAIL))).toBe(false);
    expect(items.has(DRAFT_KEYS.converted(EMAIL))).toBe(true);
    expect(await convertDraftsToStories(EMAIL, deps)).toEqual({ status: 'already-done' });
  });

  test('a newer device edit of a server draft wins; deleted drafts are deleted, not saved', async () => {
    const { deps, calls } = setup({
      [DRAFT_KEYS.drafts(EMAIL)]: [{ id: 'srv1', title: 'New', body: '<p>Edited</p>', updatedAt: 9 }],
      [DRAFT_KEYS.pendingDeletes(EMAIL)]: ['srv2'],
    }, [
      { id: 'srv1', title: 'Old', body: '<p>Before</p>', updatedAt: 1 },
      { id: 'srv2', title: 'Gone', body: '<p>Deleted</p>', updatedAt: 1 },
    ]);
    await convertDraftsToStories(EMAIL, deps);
    expect(calls.deleted).toEqual(['srv2']);
    expect(calls.updated).toEqual([['srv1', expect.objectContaining({ title: 'New' })]]);
  });

  test('the quick note draft becomes a quick note story', async () => {
    const { deps, items, calls } = setup({ [DRAFT_KEYS.quickNote(EMAIL)]: { body: 'Buy milk' } });
    expect(await convertDraftsToStories(EMAIL, deps)).toEqual({ status: 'done', converted: 1 });
    expect(calls.created[0]).toMatchObject({ title: 'Quick note', capture_source: 'quick', body: '<p>Buy milk</p>' });
    expect(items.has(DRAFT_KEYS.quickNote(EMAIL))).toBe(false);
  });

  test('offline waits; an interrupted run resumes without saving a draft twice', async () => {
    const offline = setup({ [DRAFT_KEYS.drafts(EMAIL)]: [{ id: 'draft_1', title: 'A', body: '', updatedAt: 1 }] }, [], { isOnline: async () => false });
    expect(await convertDraftsToStories(EMAIL, offline.deps)).toEqual({ status: 'offline' });
    expect(offline.calls.created).toHaveLength(0);

    let failNext = true;
    const flaky = setup({ [DRAFT_KEYS.drafts(EMAIL)]: [
      { id: 'draft_1', title: 'A', body: '', updatedAt: 1 },
      { id: 'draft_2', title: 'B', body: '', updatedAt: 2 },
    ] });
    const create = flaky.deps.createStory;
    flaky.deps.createStory = async (payload) => {
      if (payload.body === '<p>B</p>' && failNext) { failNext = false; throw new Error('network'); }
      return create(payload);
    };
    expect(await convertDraftsToStories(EMAIL, flaky.deps)).toEqual({ status: 'failed', converted: 1 });
    expect(await convertDraftsToStories(EMAIL, flaky.deps)).toEqual({ status: 'done', converted: 1 });
    expect(flaky.calls.created.map((p) => p.body)).toEqual(['<p>A</p>', '<p>B</p>']);
  });

  test('media whose device copy is gone is left out rather than blocking the story', async () => {
    const { deps, calls } = setup(
      { [DRAFT_KEYS.drafts(EMAIL)]: [{ id: 'draft_1', title: 'Trip', body: '', updatedAt: 1, attachments: [{ uri: 'file:///gone.jpg', name: 'gone.jpg', mimeType: 'image/jpeg' }] }] },
      [],
      { uploadFile: async () => { throw new Error('missing file'); } },
    );
    expect(await convertDraftsToStories(EMAIL, deps)).toEqual({ status: 'done', converted: 1 });
    expect(calls.created[0].attachments).toBeUndefined();
  });

  test('merge keeps the newest copy of each draft', () => {
    expect(mergeDrafts([{ id: 'a', title: 'old', body: '', updatedAt: 1 }], [{ id: 'a', title: 'new', body: '', updatedAt: 2 }]).map((d) => d.title)).toEqual(['new']);
  });
});
