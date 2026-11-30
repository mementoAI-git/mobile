export function hasMeaningfulStoryBodyContent(html?: string | null) {
  if (!html) return false;

  const normalized = html
    .replace(/<br\s*\/?>/gi, '')
    .replace(/<\/p>\s*<p>/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .trim();

  return normalized.length > 0;
}

const comparableText = (text: string) =>
  text
    .replace(/<\/(p|h[1-6]|li|blockquote|div)>|<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

/**
 * True when the story's words are only its title again. A one-line quick note is
 * often named with its own sentence, so the story page shows it once, as the title.
 */
export function storyBodyRepeatsTitle(title?: string | null, html?: string | null) {
  if (!title || !html) return false;
  const words = comparableText(html);
  return words.length > 0 && words === comparableText(title);
}
