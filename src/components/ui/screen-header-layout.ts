import { minTouchTarget, responsiveSpace } from '@/constants/responsive';

/**
 * The page title row every screen shares (Overview, Stories, Topics, Settings and its
 * subpages): a 44px round leading button, then the title left-aligned beside it.
 */
export const SCREEN_HEADER_ROW = {
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
  paddingHorizontal: 16,
  paddingTop: responsiveSpace(16),
  paddingBottom: responsiveSpace(12),
  minHeight: minTouchTarget(64),
} as const;

/** Space between the leading button and the title. */
export const SCREEN_HEADER_TITLE_GAP = responsiveSpace(10);
/** Leading and trailing header buttons. */
export const SCREEN_HEADER_ACTION_SIZE = 44;
