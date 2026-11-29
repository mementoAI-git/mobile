import { SCREEN_HEADER_ACTION_SIZE } from '@/components/ui/screen-header-layout';

/** Settings subpages use the shared screen header row; these size its back button. */
export function getSettingsHeaderLayout() {
  return {
    horizontalPadding: 16,
    actionSize: SCREEN_HEADER_ACTION_SIZE,
    iconSize: 22,
  } as const;
}
