import type { EnrichmentCategory } from '@/constants/enrichment';

/** Memento speaks first about a field or a story; nothing from the host is posted. */
export type ChatOpener =
  | { kind: 'field'; field: EnrichmentCategory }
  | { kind: 'story'; story: string };

/** Route params carry strings; this reads the opener back from them. */
export function chatOpenerFromParams(params: { openerField?: string; openerStory?: string }): ChatOpener | null {
  if (params.openerStory) return { kind: 'story', story: params.openerStory };
  if (params.openerField) return { kind: 'field', field: params.openerField as EnrichmentCategory };
  return null;
}
