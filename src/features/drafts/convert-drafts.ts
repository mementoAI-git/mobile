/**
 * One-time move from drafts to stories. Stories used to be kept as drafts (on the
 * device and on the server as memories with status "draft"), and quick notes kept
 * one device draft. Saving is automatic now, so every leftover draft with
 * something in it becomes a private story, and the draft storage is cleared.
 *
 * Runs once per account. Each draft is removed from the device as soon as it is
 * saved, so an interrupted run picks up where it stopped without duplicates.
 */
import { buildEditorPublishPayload } from '@/features/editor/editor-publish-payload';
import { hasStoryContent } from '@/features/editor/story-save';
import { plainTextToStoryHtml } from '@/features/voice-control/story-text';
import type { MemoryMutationPayload } from '@/features/memories/memory-mutation-payload';

export interface LegacyDraftAttachment {
  fileId?: string;
  uri: string;
  name: string;
  mimeType: string;
}

export interface LegacyDraft {
  id: string;
  title: string;
  body: string;
  updatedAt: number;
  attachments?: LegacyDraftAttachment[];
}

const account = (email: string) => email || 'anon';
export const DRAFT_KEYS = {
  drafts: (email: string) => `article_drafts_${account(email)}`,
  checkpoints: (email: string) => `article_draft_checkpoints_${account(email)}`,
  pendingDeletes: (email: string) => `article_drafts_pending_deletes_${account(email)}`,
  quickNote: (email: string) => `qc_draft_${account(email)}`,
  converted: (email: string) => `memento.drafts-converted.${account(email)}`,
};

export interface ConvertDraftsDeps {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
  isOnline(): Promise<boolean>;
  /** Drafts kept on the server (memories with status "draft"). */
  listCloudDrafts(): Promise<LegacyDraft[]>;
  createStory(payload: MemoryMutationPayload): Promise<void>;
  updateStory(id: string, payload: MemoryMutationPayload): Promise<void>;
  /** Must resolve when the draft is already gone. */
  deleteStory(id: string): Promise<void>;
  /** Uploads device media a draft never finished uploading; returns the file id. */
  uploadFile(attachment: LegacyDraftAttachment): Promise<string>;
  /** Drops leftover draft media copied into the app's documents. */
  clearDraftMedia?(): Promise<void>;
}

const isDeviceDraftId = (id: string) => id.startsWith('draft_');

function parseList(raw: string | null): LegacyDraft[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((d): d is LegacyDraft => Boolean(d) && typeof d.id === 'string')
      : [];
  } catch {
    return [];
  }
}

function parseIds(raw: string | null): string[] {
  try {
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

/** Every draft once, keeping the newest copy of each (device edits can be newer than the server's). */
export function mergeDrafts(...lists: LegacyDraft[][]): LegacyDraft[] {
  const byId = new Map<string, LegacyDraft>();
  for (const draft of lists.flat()) {
    const known = byId.get(draft.id);
    if (!known || (draft.updatedAt ?? 0) > (known.updatedAt ?? 0)) byId.set(draft.id, draft);
  }
  return [...byId.values()].sort((a, b) => (a.updatedAt ?? 0) - (b.updatedAt ?? 0));
}

/** The private story a draft becomes. Tags come later from the server. */
export function draftStoryPayload(draft: Pick<LegacyDraft, 'title' | 'body'>, attachmentIds: string[]) {
  return buildEditorPublishPayload({
    title: draft.title ?? '',
    body: draft.body ?? '',
    tags: [],
    attachmentIds,
    audience: { mode: 'private', beneficiaryIds: [], groupIds: [] },
  });
}

export type ConvertDraftsResult =
  | { status: 'done'; converted: number }
  | { status: 'already-done' }
  | { status: 'offline' }
  | { status: 'failed'; converted: number };

export async function convertDraftsToStories(email: string, deps: ConvertDraftsDeps): Promise<ConvertDraftsResult> {
  if (await deps.getItem(DRAFT_KEYS.converted(email))) return { status: 'already-done' };
  if (!(await deps.isOnline())) return { status: 'offline' };

  let converted = 0;
  try {
    // Drafts someone deleted while offline: finish deleting them, never convert them.
    const deleted = parseIds(await deps.getItem(DRAFT_KEYS.pendingDeletes(email)));
    for (const id of deleted) await deps.deleteStory(id);
    await deps.removeItem(DRAFT_KEYS.pendingDeletes(email));

    const deletedIds = new Set(deleted);
    const drafts = mergeDrafts(
      await deps.listCloudDrafts(),
      parseList(await deps.getItem(DRAFT_KEYS.drafts(email))),
      parseList(await deps.getItem(DRAFT_KEYS.checkpoints(email))),
    ).filter((draft) => !deletedIds.has(draft.id));

    for (const draft of drafts) {
      const attachmentIds: string[] = [];
      for (const attachment of draft.attachments ?? []) {
        if (attachment.fileId) { attachmentIds.push(attachment.fileId); continue; }
        try {
          attachmentIds.push(await deps.uploadFile(attachment));
        } catch (error) {
          // Offline: try again later. Online, the device copy is gone; keep the words.
          if (!(await deps.isOnline())) throw error;
        }
      }
      const snapshot = { title: draft.title ?? '', body: draft.body ?? '', attachmentIds };
      const onServer = !isDeviceDraftId(draft.id);
      if (hasStoryContent(snapshot)) {
        const payload = draftStoryPayload(draft, attachmentIds);
        if (onServer) await deps.updateStory(draft.id, payload);
        else await deps.createStory(payload);
        converted += 1;
      } else if (onServer) {
        await deps.deleteStory(draft.id);
      }
      await forget(email, draft.id, deps);
    }

    // The quick note's single device draft.
    const quickNote = await deps.getItem(DRAFT_KEYS.quickNote(email));
    if (quickNote) {
      let text = '';
      try { text = String(JSON.parse(quickNote)?.body ?? ''); } catch { /* malformed: nothing to keep */ }
      if (text.trim()) {
        await deps.createStory(draftStoryPayload({ title: '', body: plainTextToStoryHtml(text) }, []));
        converted += 1;
      }
      await deps.removeItem(DRAFT_KEYS.quickNote(email));
    }
  } catch {
    // Whatever was saved is off the device; the rest is tried again next time.
    return { status: 'failed', converted };
  }

  await deps.removeItem(DRAFT_KEYS.drafts(email));
  await deps.removeItem(DRAFT_KEYS.checkpoints(email));
  await deps.clearDraftMedia?.().catch(() => undefined);
  await deps.setItem(DRAFT_KEYS.converted(email), new Date().toISOString());
  return { status: 'done', converted };
}

/** Takes a converted draft off the device, so a rerun can't save it twice. */
async function forget(email: string, id: string, deps: ConvertDraftsDeps) {
  for (const key of [DRAFT_KEYS.drafts(email), DRAFT_KEYS.checkpoints(email)]) {
    const list = parseList(await deps.getItem(key));
    if (list.some((draft) => draft.id === id)) {
      await deps.setItem(key, JSON.stringify(list.filter((draft) => draft.id !== id)));
    }
  }
}
