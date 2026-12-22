import catalog from './explore-catalog.generated.json';
import { resolveExploreCategorySlug } from './category-identity';
import endpoint from '@/api/endpoint';

export type ExploreQuestionSource = 'starter' | 'ai-generated' | 'legacy';
export type ExploreQuestionStatus = 'unanswered' | 'answered' | 'skipped' | 'not-relevant';

/**
 * Same artwork seed and service as web. Always PNG: the native image view only
 * paints the disco SVG's background, leaving a flat coloured square.
 */
/** The identicon seed for a reflection: its question id, or the text for a personal one (routed as `new`). */
export function questionArtworkSeed(questionId: string | undefined, title: string): string {
  return questionId && questionId !== 'new' ? questionId : title;
}

export function getQuestionIdenticonUrl(seed: string): string {
  return `https://api.dicebear.com/10.x/disco/png?seed=${encodeURIComponent(seed)}`;
}

/** The same artwork as SVG, read only for its one background colour. */
export function getQuestionIdenticonSvgUrl(seed: string): string {
  return `https://api.dicebear.com/10.x/disco/svg?seed=${encodeURIComponent(seed)}`;
}

/** Each disco identicon is shapes on one solid colour: the full-size rect's fill. */
export function identiconBackgroundColour(svg: string): string | null {
  const match = svg.match(/<rect width="135" height="135" fill="(#[0-9a-fA-F]{6})"/);
  return match ? match[1].toLowerCase() : null;
}

/** White text on darker colours, near-black on light ones (WCAG relative luminance). */
export function readableInkOn(hex: string): '#ffffff' | '#170b00' {
  const channel = (offset: number) => {
    const value = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  const luminance = 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
  // Contrast with white beats contrast with near-black below about 0.18.
  return luminance < 0.18 ? '#ffffff' : '#170b00';
}

export function getQuestionSourceLabel(source?: ExploreQuestionSource): string {
  return source === 'ai-generated' ? 'Just for you'
    : source === 'legacy' ? 'From your history' : 'Starter question';
}

export function getExploreCategoryTitle(value?: string | null): string {
  const slug = resolveExploreCategorySlug(value);
  return catalog.find(category => category.slug === slug)?.title || value?.trim() || 'Topics';
}

export function getQuestionFeedbackRequest(questionId: string, status: 'skipped' | 'not-relevant') {
  if (!questionId.trim()) throw new Error('Question ID is required');
  return { url: `${endpoint.promptDetails}${encodeURIComponent(questionId)}/feedback`, body: { status } };
}
