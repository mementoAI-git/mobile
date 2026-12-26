import { useSheetChrome } from '@/components/sheets/use-sheet-chrome';
import { CalendarDateSheet, CalendarStoriesSheet } from './CalendarSheets';
import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import {
  BottomSheetModal,
  BottomSheetView,
} from '@gorhom/bottom-sheet';
import { useUiStore } from '@/store';
import { useRootNavigationState, useRouter, useSegments } from 'expo-router';
import { nativeSheetPresence } from './native-sheet-context';
import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CreateMemorySheet } from './CreateMemorySheet';
import { CreateCapsuleSheet } from './CreateCapsuleSheet';
import { AddBeneficiarySheet } from './AddBeneficiarySheet';
import { BeneficiaryActionsSheet } from './BeneficiaryActionsSheet';
import { MemoryActionsSheet } from './MemoryActionsSheet';
import { StoryDetailsSheet } from './StoryDetailsSheet';
import { CapsuleActionsSheet } from './CapsuleActionsSheet';
import { CreateGroupSheet } from './CreateGroupSheet';
import { ShareMemorySheet } from './ShareMemorySheet';
import { RecorderSheet } from './RecorderSheet';
import { MemoryInsightsSheet } from './MemoryInsightsSheet';
import { SearchMemorySheet } from './SearchMemorySheet';
import { FeedbackSheet } from './FeedbackSheet';
import { CapsuleDetailSheet } from './CapsuleDetailSheet';
import { UpgradePromptSheet } from './UpgradePromptSheet';
import { SelectSheet } from './SelectSheet';
import { DeleteAccountReasonSheet } from './DeleteAccountReasonSheet';
import { StreakSheet } from './StreakSheet';
import { EditAboutMeSheet } from './EditAboutMeSheet';
import { ChangePasswordSheet } from './ChangePasswordSheet';
import { SetupTwoFactorSheet } from './SetupTwoFactorSheet';
import { DisableTwoFactorSheet } from './DisableTwoFactorSheet';
import { RenameConversationSheet } from './RenameConversationSheet';
import { SecurityConfirmationSheet } from './SecurityConfirmationSheet';
import { DigitalMindSheet } from './DigitalMindSheet';
import { VoiceCallSettingsSheet } from './VoiceCallSettingsSheet';
import { EndVoiceSessionSheet } from './EndVoiceSessionSheet';
import { UpgradeSuccessSheet } from './UpgradeSuccessSheet';
import { CapsuleSealedSheet } from './CapsuleSealedSheet';
import { FirstStoryMilestoneSheet } from './FirstStoryMilestoneSheet';
import { AddMemberToGroupSheet } from './AddMemberToGroupSheet';
import { CancelSubscriptionConfirmationSheet } from './CancelSubscriptionConfirmationSheet';
import { GuardianLensSheet } from './GuardianLensSheet';
import { ExportArchiveSheet } from './ExportArchiveSheet';
import { AppearanceSheet } from './AppearanceSheet';
import { DailyRitualSheet } from './DailyRitualSheet';
import { ObservationNoteSheet } from './ObservationNoteSheet';
import { AiDataConsentSheet } from './AiDataConsentSheet';
import { EmojiPickerSheet } from '@/components/chat/EmojiPickerSheet';
import { getSheetActionsBottomPadding } from '@/features/layout/sheet-safe-area';

export const SHEET_CONFIGS: Record<string, {
  component: React.ComponentType<any>;
  /** Present as a native sheet (app/native-sheet.tsx) instead of an app sheet. Being rolled out page by page. */
  native?: boolean;
  /** Fixed native sheet heights (fractions of the screen); native sheets otherwise fit their content. */
  nativeDetents?: number[];
  snapPoints?: string[];
  horizontalPadding?: number;
  dynamic?: boolean;
  keyboardBehavior?: 'interactive' | 'fillParent' | 'extend';
  keyboardBlurBehavior?: 'restore' | 'dismiss' | 'none';
  androidKeyboardInputMode?: 'adjustPan' | 'adjustResize';
  /** Short confirmation: skips the minimum sheet height, like web alert dialogs. */
  compact?: boolean;
  /** Fixed height as a share of the screen, like web's `h-[80dvh]` search sheet. */
  screenHeightRatio?: number;
}> = {
  'calendar-date': { component: CalendarDateSheet, native: true, dynamic: true },
  'calendar-stories': { component: CalendarStoriesSheet, native: true, dynamic: false, snapPoints: ['65%'] },
  'create-memory': { component: CreateMemorySheet, native: true, snapPoints: ['90%'], keyboardBehavior: 'extend' },
  'create-capsule': { component: CreateCapsuleSheet, snapPoints: ['92%'], keyboardBehavior: 'fillParent' },
  'add-beneficiary': { component: AddBeneficiarySheet, native: true, snapPoints: ['92%'], dynamic: false, keyboardBehavior: 'fillParent', androidKeyboardInputMode: 'adjustResize' },
  'beneficiary-actions': { component: BeneficiaryActionsSheet, native: true, dynamic: true },
  'memory-actions': { component: MemoryActionsSheet, native: true, dynamic: true },
  // A SwiftUI Form on iOS scrolls, so the sheet has fixed heights instead of fitting its content.
  'memory-details': { component: StoryDetailsSheet, native: true, nativeDetents: [0.6, 0.92], horizontalPadding: 0, dynamic: false, snapPoints: ['60%', '92%'] },
  'capsule-actions': { component: CapsuleActionsSheet, dynamic: true },
  'share-memory': { component: ShareMemorySheet, native: true, dynamic: true },
  'add-member-to-group': { component: AddMemberToGroupSheet, native: true, snapPoints: ['88%'], dynamic: false, keyboardBehavior: 'fillParent', androidKeyboardInputMode: 'adjustResize' },
  'create-group': { component: CreateGroupSheet, native: true, snapPoints: ['78%'], dynamic: false, keyboardBehavior: 'fillParent', androidKeyboardInputMode: 'adjustResize' },
  // Overview record button: a short recorder that saves straight to Stories.
  'recorder': { component: RecorderSheet, native: true, dynamic: true, compact: true },
  'memory-insights': { component: MemoryInsightsSheet, native: true, snapPoints: ['88%'] },
  'search-memory': { component: SearchMemorySheet, native: true, nativeDetents: [0.8], horizontalPadding: 0, screenHeightRatio: 0.8, dynamic: false, keyboardBehavior: 'extend', keyboardBlurBehavior: 'none' },
  'feedback': { component: FeedbackSheet, snapPoints: ['90%'], dynamic: true, keyboardBehavior: 'fillParent' },
  'capsule-detail': { component: CapsuleDetailSheet, snapPoints: ['92%'] },
  'upgrade-prompt': { component: UpgradePromptSheet, native: true, dynamic: true },
  'upgrade-success': { component: UpgradeSuccessSheet, native: true, dynamic: true },
  'capsule-sealed': { component: CapsuleSealedSheet, dynamic: true },
  'first-story-milestone': { component: FirstStoryMilestoneSheet, native: true, dynamic: true },
  'select': { component: SelectSheet, native: true, dynamic: true },
  'delete-account-reason': { component: DeleteAccountReasonSheet, native: true, snapPoints: ['92%'], dynamic: false, keyboardBehavior: 'fillParent', androidKeyboardInputMode: 'adjustResize' },
  'streak': { component: StreakSheet, native: true, dynamic: true },
  'edit-about-me': { component: EditAboutMeSheet, native: true, dynamic: true, keyboardBehavior: 'interactive', androidKeyboardInputMode: 'adjustResize' },
  'cancel-subscription-confirmation': { component: CancelSubscriptionConfirmationSheet, native: true, horizontalPadding: 0, dynamic: true, compact: true },
  'change-password': { component: ChangePasswordSheet, native: true, snapPoints: ['100%'], dynamic: true, keyboardBehavior: 'interactive', keyboardBlurBehavior: 'restore', androidKeyboardInputMode: 'adjustResize' },
  'setup-two-factor': { component: SetupTwoFactorSheet, native: true, snapPoints: ['92%'], dynamic: false, keyboardBehavior: 'fillParent' },
  'disable-two-factor': { component: DisableTwoFactorSheet, native: true, dynamic: true, keyboardBehavior: 'interactive', androidKeyboardInputMode: 'adjustResize' },
  'rename-conversation': { component: RenameConversationSheet, native: true, dynamic: true, keyboardBehavior: 'interactive', androidKeyboardInputMode: 'adjustResize' },
  'security-confirmation': { component: SecurityConfirmationSheet, native: true, horizontalPadding: 0, dynamic: true, compact: true },
  // Only a name field now: fitted to its content, without the usual minimum height.
  'digital-mind': { component: DigitalMindSheet, native: true, dynamic: true, compact: true },
  // Taller than one screen with every voice listed: it scrolls inside a full-height sheet.
  'voice-call-settings': { component: VoiceCallSettingsSheet, native: true, snapPoints: ['92%'], dynamic: false },
  'end-voice-session': { component: EndVoiceSessionSheet, native: true, dynamic: true, compact: true },
  'guardian-lens': { component: GuardianLensSheet, native: true, dynamic: true },
  'export-archive': { component: ExportArchiveSheet, native: true, dynamic: true },
  'appearance': { component: AppearanceSheet, native: true, dynamic: true },
  'daily-ritual': { component: DailyRitualSheet, native: true, dynamic: true },
  'observation-note': { component: ObservationNoteSheet, native: true, dynamic: true, keyboardBehavior: 'interactive', androidKeyboardInputMode: 'adjustResize' },
  'emoji-picker': { component: EmojiPickerSheet, native: true, nativeDetents: [0.42, 0.65], dynamic: false, snapPoints: ['42%', '65%'] },
  // One-time AI data disclosure before the first chat message or voice call.
  'ai-data-consent': { component: AiDataConsentSheet, native: true, dynamic: true },
};

// Sheets that manage their own BottomSheetView / layout
export const SELF_MANAGED = new Set([
  'calendar-stories',
  'create-capsule', 'capsule-detail', 'memory-insights',
  'create-memory', 'create-group', 'add-beneficiary', 'streak',
  'add-member-to-group',
  'change-password', 'setup-two-factor',
  'emoji-picker', 'delete-account-reason',
  'voice-call-settings',
]);

const MODAL_SEGMENTS = new Set([
  'coming-soon',
  'voice-call',
  'share',
  'editor',
  'create',
  'article',
]);

/**
 * SheetManager uses BottomSheetModal (not BottomSheet) so every sheet renders
 * through the BottomSheetModalProvider portal — always at the very root of the
 * component tree, above the tab bar and any other absolutely-positioned elements.
 */
export function SheetManager({ isModal = false }: { isModal?: boolean }) {
  const activeSheet = useUiStore((s) => s.activeSheet);
  const sheetProps = useUiStore((s) => s.sheetProps);
  const closeSheet = useUiStore((s) => s.closeSheet);
  const rootNavigationState = useRootNavigationState();
  const segments = useSegments();
  const modalRef = useRef<BottomSheetModal>(null);
  const afterDismissRef = useRef<(() => void) | null>(null);
  const insets = useSafeAreaInsets();
  const navigationReady = Boolean(rootNavigationState?.key);
  const router = useRouter();
  const isNativeSheet = Boolean(activeSheet && SHEET_CONFIGS[activeSheet]?.native);

  const currentSegment = segments[0] as string | undefined;
  const isCurrentSegmentModal = currentSegment ? MODAL_SEGMENTS.has(currentSegment) : false;
  // This instance renders sheets for the current route (root vs native modal).
  const rendersHere = isModal === isCurrentSegmentModal;

  // Prevent global sheets from mounting before Expo Router has created the
  // navigation container. This avoids the classic ``Couldn't find a navigation context``
  // render crash when a sheet opens during app boot or redirect timing.
  useEffect(() => {
    if (!navigationReady) {
      if (activeSheet) closeSheet();
      return;
    }

    // Native sheets are a route: push it when one opens, pop it when the sheet closes.
    if (rendersHere) {
      if (isNativeSheet && !nativeSheetPresence.presented) {
        nativeSheetPresence.presented = true;
        router.push('/native-sheet');
        return;
      }
      if (!isNativeSheet && nativeSheetPresence.presented) {
        nativeSheetPresence.presented = false;
        if (router.canGoBack()) router.back();
      }
      if (isNativeSheet) return;
    }

    // A sheet opened while another instance's route was in front (a call
    // starting as the voice page closes) presents once this one renders.
    if (activeSheet && rendersHere) {
      const t = setTimeout(() => {
        modalRef.current?.present();
      }, 50);
      return () => clearTimeout(t);
    } else if (!activeSheet) {
      modalRef.current?.dismiss();
    }
  }, [activeSheet, closeSheet, isNativeSheet, navigationReady, rendersHere, router]);

  const handleDismiss = useCallback(() => {
    // Called by the sheet when the user swipes it down or taps the backdrop
    closeSheet();
    const afterDismiss = afterDismissRef.current;
    afterDismissRef.current = null;
    afterDismiss?.();
  }, [closeSheet]);

  const animateClose = useCallback((afterDismiss?: () => void) => {
    // Open a follow-up sheet only after this modal finishes dismissing.
    // Ignore native press events passed by existing onPress={onClose} consumers.
    afterDismissRef.current = typeof afterDismiss === 'function' ? afterDismiss : null;
    modalRef.current?.dismiss();
  }, []);

  const expandSheet = useCallback(() => {
    modalRef.current?.expand();
  }, []);

  const collapseSheet = useCallback(() => {
    modalRef.current?.snapToIndex(0);
  }, []);


  const config = activeSheet && !isNativeSheet ? SHEET_CONFIGS[activeSheet] : null;
  const SheetContent = config?.component ?? null;
  const chrome = useSheetChrome({ compact: config?.compact });
  const { height: windowHeight } = useWindowDimensions();
  const snapPoints = useMemo(() => {
    if (config?.screenHeightRatio) return chrome.snapPoints([Math.round(windowHeight * config.screenHeightRatio)]);
    return config?.snapPoints ? chrome.snapPoints(config.snapPoints) : undefined;
  }, [chrome, config?.snapPoints, config?.screenHeightRatio, windowHeight]);

  if (!navigationReady) return null;

  // Render logic to prevent duplicate sheets in root vs local native modals
  if (!rendersHere) return null;

  return (
    <BottomSheetModal
      key={activeSheet ?? 'none'}
      ref={modalRef}
      {...chrome.props}
      snapPoints={snapPoints}
      enableDynamicSizing={config?.dynamic ?? true}
      enableContentPanningGesture={activeSheet !== 'calendar-date'}
      enablePanDownToClose
      onDismiss={handleDismiss}
      keyboardBehavior={(config?.keyboardBehavior as any) ?? 'interactive'}
      keyboardBlurBehavior={(config?.keyboardBlurBehavior as any) ?? 'restore'}
      android_keyboardInputMode={config?.androidKeyboardInputMode ?? 'adjustPan'}
    >
      {SheetContent && activeSheet ? (
        SELF_MANAGED.has(activeSheet) ? (
          <SheetContent
            {...sheetProps}
            onClose={animateClose}
            expandSheet={expandSheet}
            collapseSheet={collapseSheet}
          />
        ) : (
          // Fills at least the minimum sheet height. Sheets with buttons put them in
          // <SheetActions> on a SHEET_FILL root, so the CTA always sits 8px above the
          // home indicator, never floating mid-sheet under short content.
          <BottomSheetView style={{ ...(config?.screenHeightRatio ? { flex: 1 } : { minHeight: chrome.minContentHeight }), paddingHorizontal: config?.horizontalPadding ?? 20, paddingBottom: getSheetActionsBottomPadding(insets.bottom) }}>
            <SheetContent {...sheetProps} onClose={animateClose} />
          </BottomSheetView>
        )
      ) : (
        // BottomSheetModal requires at least one child when mounted
        <BottomSheetView style={{ height: 1 }}>{null}</BottomSheetView>
      )}
    </BottomSheetModal>
  );
}
