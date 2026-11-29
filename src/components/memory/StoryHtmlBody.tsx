import { useThemeStyles } from '@/hooks/use-theme-colors';
import type { ThemeColors } from '@/constants/tokens';
import React from 'react';
import { Linking, Platform, StyleSheet, Text, View } from 'react-native';
import { COLORS } from '@/constants/tokens';
import { TYPE } from '@/constants/typography';
import { RULED_FIRST_LINE_OFFSET, RULED_PITCH, RULED_RIGHT_INSET, RULED_TEXT_INSET } from '@/features/editor/ruled-paper';
import { decodeHtmlEntities, parseStoryHtmlBlocks, type StoryHtmlBlock } from '@/features/memories/story-html';

function renderInlineHtml(html: string, keyPrefix: string, styles: ReturnType<typeof createStyles>, inlineStyles: ReturnType<typeof createInlineStyles>): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  let remaining = html;
  let index = 0;

  const tokenRegex = /<(strong|b|em|i|s|strike|u|a)([^>]*)>([\s\S]*?)<\/\1>|<br\s*\/?>/i;

  while (remaining.length > 0) {
    const match = remaining.match(tokenRegex);

    if (!match || match.index === undefined) {
      const text = decodeHtmlEntities(remaining);
      if (text) nodes.push(text);
      break;
    }

    const startIndex = match.index;
    if (startIndex > 0) {
      const textBefore = decodeHtmlEntities(remaining.slice(0, startIndex));
      if (textBefore) nodes.push(textBefore);
    }

    const full = match[0];
    if (/^<br/i.test(full)) {
      nodes.push('\n');
    } else {
      const tag = (match[1] ?? '').toLowerCase();
      const attributes = match[2] ?? '';
      const href = attributes.match(/\bhref\s*=\s*["']([^"']+)["']/i)?.[1];
      const inner = match[3] ?? '';
      const childStyle = [styles.inlineBase, inlineStyles[tag as keyof typeof inlineStyles] ?? null];
      const child = renderInlineHtml(inner, `${keyPrefix}-${index}`, styles, inlineStyles);

      nodes.push(
        <Text
          key={`${keyPrefix}-${index}`}
          style={childStyle}
          onPress={tag === 'a' && href ? () => Linking.openURL(href).catch(() => {}) : undefined}
        >
          {child}
        </Text>,
      );
    }

    remaining = remaining.slice(startIndex + full.length);
    index += 1;
  }

  return nodes;
}

function renderBlock(block: StoryHtmlBlock, index: number, styles: ReturnType<typeof createStyles>, inlineStyles: ReturnType<typeof createInlineStyles>) {
  switch (block.type) {
    case 'h1':
      return (
        <Text key={`h1-${index}`} style={styles.h1}>
          {renderInlineHtml(block.html, `h1-${index}`, styles, inlineStyles)}
        </Text>
      );
    case 'h2':
      return (
        <Text key={`h2-${index}`} style={styles.h2}>
          {renderInlineHtml(block.html, `h2-${index}`, styles, inlineStyles)}
        </Text>
      );
    case 'blockquote':
      return (
        <View key={`quote-${index}`} style={styles.blockquoteWrap}>
          <Text style={styles.blockquoteText}>
            {renderInlineHtml(block.html, `quote-${index}`, styles, inlineStyles)}
          </Text>
        </View>
      );
    case 'ul':
    case 'ol':
      return (
        <View key={`${block.type}-${index}`} style={styles.listWrap}>
          {block.items.map((item, itemIndex) => (
            <View key={`${block.type}-${index}-${itemIndex}`} style={styles.listRow}>
              <Text style={styles.listMarker}>{block.type === 'ol' ? `${itemIndex + 1}.` : '•'}</Text>
              <Text style={styles.paragraph}>
                {renderInlineHtml(item, `${block.type}-${index}-${itemIndex}`, styles, inlineStyles)}
              </Text>
            </View>
          ))}
        </View>
      );
    case 'paragraph':
    default:
      return (
        <Text key={`p-${index}`} style={styles.paragraph}>
          {renderInlineHtml(block.html, `p-${index}`, styles, inlineStyles)}
        </Text>
      );
  }
}

/**
 * iOS sets React Native text about 2pt lower in a tall line box than the editor's WebView
 * does; lifting the block keeps each line centred between its two rules, as in the editor.
 */
const NATIVE_TEXT_NUDGE = Platform.OS === 'ios' ? -2 : 0;

/**
 * `ruled`: the story page's notebook paper, as the editor lays it out. Every line is one
 * rule apart (no paragraph gaps, headings two lines), blank lines are kept, and the text
 * starts right of the margin line, its baseline just above each rule.
 */
export function StoryHtmlBody({ html, ruled = false }: { html?: string | null; ruled?: boolean }) {
  const plainStyles = useThemeStyles(createStyles);
  const ruledStyles = useThemeStyles(createRuledStyles);
  const styles = ruled ? ruledStyles : plainStyles;
  const inlineStyles = useThemeStyles(createInlineStyles);
  const blocks = React.useMemo(() => parseStoryHtmlBlocks(html, { keepBlankLines: ruled }), [html, ruled]);

  if (blocks.length === 0) return null;

  return (
    <View style={ruled ? { paddingTop: RULED_FIRST_LINE_OFFSET, marginTop: NATIVE_TEXT_NUDGE, paddingLeft: RULED_TEXT_INSET, paddingRight: RULED_RIGHT_INSET } : undefined}>
      {blocks.map((block, index) => renderBlock(block, index, styles, inlineStyles))}
    </View>
  );
}

const createInlineStyles = (COLORS: ThemeColors) => ({
  strong: {...TYPE.bodyStrong, color: COLORS.textStrong},
  b: {...TYPE.bodyStrong, color: COLORS.textStrong},
  em: { fontStyle: 'italic' as const },
  i: { fontStyle: 'italic' as const },
  s: { textDecorationLine: 'line-through' as const },
  strike: { textDecorationLine: 'line-through' as const },
  u: { textDecorationLine: 'underline' as const },
  a: { color: COLORS.brand, textDecorationLine: 'underline' as const },
});

/** The ruled page: everything on the body pitch, with no gaps between blocks. */
const createRuledStyles = (COLORS: ThemeColors) => {
  const base = createStyles(COLORS);
  return StyleSheet.create({
    inlineBase: { ...base.inlineBase, lineHeight: RULED_PITCH },
    paragraph: { ...base.paragraph, lineHeight: RULED_PITCH, marginBottom: 0, minHeight: RULED_PITCH },
    h1: { ...base.h1, lineHeight: RULED_PITCH * 2, marginBottom: 0 },
    h2: { ...base.h2, lineHeight: RULED_PITCH * 2, marginBottom: 0 },
    blockquoteWrap: { ...base.blockquoteWrap, marginBottom: 0 },
    blockquoteText: { ...base.blockquoteText, lineHeight: RULED_PITCH },
    listWrap: { ...base.listWrap, marginBottom: 0, gap: 0 },
    listRow: base.listRow,
    listMarker: { ...base.listMarker, lineHeight: RULED_PITCH },
  });
};

const createStyles = (COLORS: ThemeColors) => StyleSheet.create({
  inlineBase: {
    ...TYPE.body,
    color: COLORS.textStrong,
  },
  paragraph: {
    ...TYPE.body,
    color: COLORS.textStrong,
    marginBottom: 14,
  },
  h1: {
    ...TYPE.screenTitle,
    color: COLORS.textStrong,
    marginBottom: 14,
  },
  h2: {
    ...TYPE.sectionTitle,
    color: COLORS.textStrong,
    marginBottom: 14,
  },
  blockquoteWrap: {
    borderLeftWidth: 3,
    borderLeftColor: COLORS.brand,
    paddingLeft: 12,
    marginBottom: 14,
  },
  blockquoteText: {
    ...TYPE.body,
    color: COLORS.textWeak,
    fontStyle: 'italic',
  },
  listWrap: {
    marginBottom: 14,
    gap: 8,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  listMarker: {
    width: 18,
    ...TYPE.bodyStrong,
    color: COLORS.textStrong,
  },
});
