import type { ThemeColors } from '@/constants/tokens';
import { TYPE_METRICS } from '@/constants/typography';

/**
 * Ruled notebook paper for the mobile story editor: a margin line down the page and
 * horizontal rules one body line apart. The title sits on an unruled header band;
 * the body's text sits on the rules, so the pitch is the body line height (rounded to
 * whole points so the rules never drift from the text).
 */
export const RULED_MARGIN_X = 24;
/** Where title and body text start: just right of the margin line. */
export const RULED_TEXT_INSET = 36;
export const RULED_RIGHT_INSET = 20;
export const RULED_PITCH = Math.round(TYPE_METRICS.body.lineHeight);
const BODY_FONT = TYPE_METRICS.body.fontSize;
/**
 * Space above the body's first line so its baseline sits 1pt above the first rule
 * (rules are drawn at the bottom of each pitch, from the top of the page). The
 * baseline is half the leading plus the ascent (about 0.8em) below the line top.
 */
export const RULED_FIRST_LINE_OFFSET = Math.max(0, Math.round(RULED_PITCH / 2 - BODY_FONT * 0.3 - 2));
/**
 * The title's own rule: the title's line box is lifted this much so the rule under
 * it sits just below the title baseline (editorTitle 24/32: baseline ~23pt down).
 */
export const RULED_TITLE_RULE_LIFT = 7;

export const ruledLineColor = (colors: ThemeColors) => colors.strokeWeak;
/** The classic notebook margin, in a soft brand tint (20%). */
export const ruledMarginColor = (colors: ThemeColors) => `${colors.brand}33`;

/**
 * CSS that turns the editor into ruled paper. The rules and margin are the page's
 * (body) background, which covers the whole scrollable canvas, so they run the full
 * length of the story. Every block keeps to whole lines (paragraphs and lists lose
 * their extra gap, headings take two lines) so text stays on the rules. `withMargin`
 * draws the margin line in the page too, for when the WebView is opaque and would
 * hide the native one behind it.
 */
export function buildRuledPaperCSS(
  colors: ThemeColors,
  { withMargin, paintRules = true }: { withMargin: boolean; paintRules?: boolean },
): string {
  const pitch = RULED_PITCH;
  const rule = ruledLineColor(colors);
  const margin = ruledMarginColor(colors);
  const layers = [
    `linear-gradient(to bottom, transparent ${pitch - 1}px, ${rule} ${pitch - 1}px, ${rule} ${pitch}px)`,
    ...(withMargin
      ? [`linear-gradient(to right, transparent ${RULED_MARGIN_X}px, ${margin} ${RULED_MARGIN_X}px, ${margin} ${RULED_MARGIN_X + 1}px, transparent ${RULED_MARGIN_X + 1}px)`]
      : []),
  ];
  // paintRules: false is the auto-height editor: the native page draws the rules (so the
  // title, body and empty page share them), and the body only keeps its text on the
  // pitch. No min-heights there: the WebView sizes itself to the text.
  const paper = paintRules
    ? `
        html, body { min-height: 100%; }
        body {
          background-image: ${layers.join(', ')};
          background-size: ${withMargin ? `100% ${pitch}px, 100% ${pitch}px` : `100% ${pitch}px`};
          background-repeat: repeat-y;
          background-position: 0 0;
        }`
    : '';
  return `${paper}
        .tiptap, .ProseMirror {
          padding: 0 ${RULED_RIGHT_INSET}px ${pitch}px ${RULED_TEXT_INSET}px !important;
          margin-top: ${RULED_FIRST_LINE_OFFSET}px;
          line-height: ${pitch}px;
          ${paintRules ? `min-height: calc(100vh - ${RULED_FIRST_LINE_OFFSET}px);` : ''}
        }
        .tiptap p, .ProseMirror p,
        .tiptap ul, .ProseMirror ul, .tiptap ol, .ProseMirror ol,
        .tiptap li, .ProseMirror li,
        .tiptap blockquote, .ProseMirror blockquote { margin: 0 !important; line-height: ${pitch}px; }
        .tiptap li p, .ProseMirror li p { margin: 0 !important; }
        .tiptap h1, .ProseMirror h1, .tiptap h2, .ProseMirror h2 { margin: 0 !important; line-height: ${pitch * 2}px; }
  `;
}
