import { hs, radius, vs } from '@/constants/responsive';

/** The Pro card draws its gradient as a border this wide; the onboarding card keeps a clear one so both are the same size. */
export const COMPACT_CARD_BORDER = 1.5;

/** One sizing for the Settings hub's Pro card and onboarding card. */
export const COMPACT_CARD = {
  radius: radius(16),
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: hs(12),
    paddingHorizontal: hs(16),
    paddingVertical: vs(12),
  },
  /** The small pill action on the right ("Manage plan", "Start"). */
  action: {
    flexShrink: 0,
    borderRadius: 999,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: hs(14),
    paddingVertical: vs(8),
  },
} as const;
