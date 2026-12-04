import type { ThemeColors } from '@/constants/tokens';
import { TYPE_METRICS } from '@/constants/typography';
import { buildRuledPaperCSS } from './ruled-paper';

/**
 * `transparent` lets a page backdrop (the add-story album paper) show through the WebView.
 * `ruled` draws notebook rules (mobile story editor); see ruled-paper.ts.
 * `autoHeight` sizes the WebView to its text; the native page then draws the rules.
 */
/** The story body is never shorter than this, so there is always somewhere to tap and type. */
export const STORY_BODY_MIN_HEIGHT = 160;

export function buildEditorThemeCSS(
  colors: ThemeColors,
  {
    transparent = false,
    ruled = false,
    autoHeight = false,
  }: { transparent?: boolean; ruled?: boolean; autoHeight?: boolean } = {},
): string {
  return `
        * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
        body { margin: 0; padding: 0; background: ${transparent ? 'transparent' : colors.background}; color: ${colors.textBase}; caret-color: ${colors.textStrong}; }
        .tiptap, .ProseMirror {
          padding: 8px 20px 20px 20px !important;
          font-size: ${TYPE_METRICS.body.fontSize}px;
          line-height: ${TYPE_METRICS.body.lineHeight}px;
          color: ${colors.textBase};
          font-family: ui-rounded, -apple-system, sans-serif;
          outline: none;
          word-break: break-word;
        }
        .tiptap ::selection, .ProseMirror ::selection, .tiptap::selection, .ProseMirror::selection {
          background-color: ${colors.activeFill} !important;
          color: ${colors.activeText} !important;
          -webkit-text-fill-color: ${colors.activeText} !important;
        }
        .tiptap .highlight-background, .ProseMirror .highlight-background,
        .tiptap .highlight-background *, .ProseMirror .highlight-background * {
          background-color: ${colors.activeFill} !important;
          color: ${colors.activeText} !important;
          -webkit-text-fill-color: ${colors.activeText} !important;
        }
        .tiptap p, .ProseMirror p { margin: 0 0 8px 0; }
        .tiptap h1, .ProseMirror h1 { font-size: ${TYPE_METRICS.screenTitle.fontSize}px; line-height: ${TYPE_METRICS.screenTitle.lineHeight}px; font-weight: 700; margin: 0 0 8px 0; color: ${colors.textStrong}; }
        .tiptap h2, .ProseMirror h2 { font-size: ${TYPE_METRICS.sectionTitle.fontSize}px; line-height: ${TYPE_METRICS.sectionTitle.lineHeight}px; font-weight: 600; margin: 0 0 8px 0; color: ${colors.textStrong}; }
        .tiptap u, .ProseMirror u { text-decoration: underline; text-decoration-color: ${colors.textWeak}; text-underline-offset: 3px; }
        .tiptap strong, .ProseMirror strong { color: ${colors.textStrong}; }
        .tiptap em, .ProseMirror em { color: ${colors.textBase}; }
        .tiptap s, .ProseMirror s { text-decoration: line-through; color: ${colors.textWeak}; }
        .tiptap ul, .ProseMirror ul, .tiptap ol, .ProseMirror ol { padding-left: 20px; margin: 0 0 8px 0; }
        .tiptap blockquote, .ProseMirror blockquote { border-left: 3px solid ${colors.brand}; padding-left: 12px; margin: 0 0 8px 0; color: ${colors.textWeak}; font-style: italic; }
        .tiptap .ProseMirror-focused { outline: none; }
        .ProseMirror-placeholder { color: ${colors.textMuted}; pointer-events: none; }
        .tiptap a, .ProseMirror a { color: ${colors.brand}; }
        /* No placeholder: people just type, as in Notes. */
        .tiptap p.is-editor-empty:first-child::before, .ProseMirror p.is-editor-empty:first-child::before { content: none !important; display: none !important; }
        /* The editable area fills the page, so a tap anywhere below the title starts typing.
           Auto-height sizes the WebView from this element, so it gets a fixed floor instead
           of 100vh (which would follow the WebView's own height and never let it shrink, or
           stay at nothing while the story is empty). */
        .tiptap, .ProseMirror { min-height: ${autoHeight ? `${STORY_BODY_MIN_HEIGHT}px` : '100vh'}; }
${ruled ? buildRuledPaperCSS(colors, { withMargin: !transparent && !autoHeight, paintRules: !autoHeight }) : ''}

  `;
}
