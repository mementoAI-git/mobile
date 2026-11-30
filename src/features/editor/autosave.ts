/** True when a title or body has words in it (empty paragraphs and spaces don't count). */
export function isMeaningfulDraftContent(title: string, body: string): boolean {
  const cleanTitle = (title || '').trim();
  const cleanBody = (body || '').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim();
  return cleanTitle.length > 0 || cleanBody.length > 0;
}
