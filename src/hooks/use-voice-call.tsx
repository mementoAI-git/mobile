import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { router, useGlobalSearchParams, usePathname } from 'expo-router';
import * as Haptics from '@/lib/haptics';
import { Platform } from 'react-native';

import { CallActivityController, createCallActivityAdapter } from '@/features/chat/call-activity';
import { isCallLive } from '@/features/chat/call-indicator';
import { useBackgroundMusic } from '@/hooks/use-background-music';
import { useVoiceMode, type VoiceCallActionEffects } from '@/hooks/use-voice-mode';
import { useAuthStore, useUiStore } from '@/store';
import { toast } from '@/components/ui/Toast';
import { voiceControl } from '@/features/voice-control/registry';
import { isCurrentScreen, voiceScreenName } from '@/features/voice-control/screen-names';
import { useRecordingSession } from '@/features/overview/recording-session';
import { callBlockReason, freeVoiceUsedUp, setMicrophoneHolder, useMicrophoneStore } from '@/features/chat/call-availability';
import { queryClient } from '@/lib/query-client';
import { queryKeys } from '@/constants/query-keys';
import type { VoiceUsage } from '@/features/chat/voice-usage';
import { useVoiceUsage } from '@/hooks/queries/use-voice-usage';

export const VOICE_CALL_PATH = '/voice-call';

export type VoiceCallConfig = {
  memoryId?: string | null;
  voiceName?: string;
};

type VoiceCallContextValue = {
  voice: ReturnType<typeof useVoiceMode>;
  /** Set which conversation and voice the next call uses. Ignored during a call. */
  configure(config: VoiceCallConfig): void;
  /** The conversation and voice the call uses. */
  config: VoiceCallConfig;
  /**
   * Starts a call with this conversation and voice. The call runs here, in the
   * provider, and shows as the floating call over every screen.
   */
  startCall(config: VoiceCallConfig): void;
  /** Why a new call can't start now (see callBlockReason), or null. */
  callBlocked: string | null;
  /**
   * For anything that offers a new call: true when one can start; otherwise says why
   * (a toast) and returns false.
   */
  requestCall(): boolean;
  /** Opens the call screen (Talk, Voice) unless a call can't start now. */
  openCall(): void;
};

const VoiceCallContext = createContext<VoiceCallContextValue | null>(null);

/**
 * Owns the single voice call for the whole app, so a call survives leaving
 * the call screen. The call screen and the floating call bar are views onto it.
 */
export function VoiceCallProvider({ children }: { children: React.ReactNode }) {
  const [config, setConfig] = useState<VoiceCallConfig>({});
  const pathname = usePathname();
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;
  const { mode } = useGlobalSearchParams<{ mode?: string }>();
  const modeRef = useRef(mode);
  modeRef.current = mode;
  // Voice tools say which screen the host is on after every action.
  useEffect(() => {
    voiceControl.setScreenName(() =>
      voiceScreenName(pathnameRef.current, modeRef.current ? `mode=${modeRef.current}` : ''),
    );
  }, []);

  const leaveCallScreen = useCallback(() => {
    if (pathnameRef.current === VOICE_CALL_PATH && router.canGoBack()) router.back();
  }, []);

  const callActions = useMemo<VoiceCallActionEffects>(
    () => ({
      navigate: (href) => {
        // Already there (an edit made on this screen): stay, so the host
        // sees the change in place instead of the screen reopening.
        if (isCurrentScreen(href, pathnameRef.current)) return;
        leaveCallScreen();
        router.push(href as never);
      },
      onModelEndedCall: leaveCallScreen,
    }),
    [leaveCallScreen],
  );

  const voice = useVoiceMode({
    memoryId: config.memoryId,
    voiceName: config.voiceName,
    callActions,
  });
  // Report handled connection failures through app UI, not development LogBox.
  useEffect(() => {
    if (voice.connectionFailure?.kind === 'connection-error') {
      toast('Your voice connection was interrupted. Please try again.', 'error');
    }
  }, [voice.connectionFailure]);

  const active = voice.isConnected || voice.isConnecting;
  // A story recording holds the microphone (any recorder: Overview, editor, onboarding),
  // or the Overview recorder is starting one.
  const recordingHolding = useMicrophoneStore((state) => state.recordings > 0);
  const overviewRecorderPhase = useRecordingSession().phase;
  const recordingBusy = recordingHolding || overviewRecorderPhase === 'starting';
  const callBlocked = callBlockReason(voice, recordingBusy);
  const callBlockedRef = useRef(callBlocked);
  callBlockedRef.current = callBlocked;
  const requestCall = useCallback(() => {
    const reason = callBlockedRef.current;
    if (reason) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      toast(reason, 'info');
      return false;
    }
    // Free minutes used up this month: offer Pro now instead of a call that the server
    // will refuse after a wait. Only from usage already fetched; the server still decides.
    if (freeVoiceUsedUp(queryClient.getQueryData<VoiceUsage>(queryKeys.voiceUsage))) {
      useUiStore.getState().openSheet('upgrade-prompt', { returnPath: '/(tabs)/chat' });
      return false;
    }
    return true;
  }, []);
  // A call holds the microphone from connecting until it has hung up.
  const callHoldsMicrophone = voice.isConnected || voice.isConnecting || voice.isEnding;
  useEffect(() => {
    setMicrophoneHolder('call', callHoldsMicrophone);
  }, [callHoldsMicrophone]);
  const openCall = useCallback(() => {
    if (requestCall()) router.push(VOICE_CALL_PATH);
  }, [requestCall]);
  const activeRef = useRef(active);
  activeRef.current = active;

  const configure = useCallback((next: VoiceCallConfig) => {
    if (activeRef.current) return;
    setConfig((current) =>
      current.memoryId === next.memoryId && current.voiceName === next.voiceName ? current : next,
    );
  }, []);

  const { pauseForVoice, resumeAfterVoice } = useBackgroundMusic();
  // Music would be heard in the call or the recording.
  const microphoneInUse = active || recordingHolding;
  useEffect(() => {
    if (microphoneInUse) pauseForVoice();
    else resumeAfterVoice();
  }, [microphoneInUse, pauseForVoice, resumeAfterVoice]);

  const token = useAuthStore((state) => state.token);
  // Kept fresh while signed in (and after every call), so requestCall knows the free allowance.
  useVoiceUsage({ enabled: Boolean(token) });
  const { disconnect } = voice;
  useEffect(() => {
    if (!token && active) void disconnect();
  }, [active, disconnect, token]);

  // iOS Live Activity: the call in the Dynamic Island and on the lock screen.
  const voiceRef = useRef(voice);
  voiceRef.current = voice;
  const callActivity = useMemo(() => {
    const adapter = createCallActivityAdapter(Platform.OS);
    return { adapter, controller: new CallActivityController(adapter) };
  }, []);
  const callLive = isCallLive(voice);
  useEffect(() => {
    callActivity.controller.sync({
      isConnected: callLive,
      isMuted: voice.isMuted,
      isAiSpeaking: voice.isAiSpeaking,
      recordingTime: voiceRef.current.recordingTime,
    });
  }, [callActivity, callLive, voice.isMuted, voice.isAiSpeaking]);
  useEffect(() => {
    const subscription = callActivity.adapter?.onAction((action) => {
      const current = voiceRef.current;
      // A button on a card with no live call behind it just clears the card.
      if (!isCallLive(current)) {
        callActivity.controller.endNow();
        return;
      }
      if (action === 'end') void current.disconnect();
      else current.setMuted(!current.isMuted);
    });
    return () => subscription?.remove();
  }, [callActivity]);

  // Connect once the new conversation and voice reach useVoiceMode: connect()
  // reads them from the render that applied them.
  const [pendingStart, setPendingStart] = useState(false);
  const startCall = useCallback((next: VoiceCallConfig) => {
    // A call is connecting, live or ending (never swap its conversation or voice), or a
    // recording holds the microphone. Entry points say why first (requestCall).
    if (callBlockedRef.current) return;
    setConfig((current) =>
      current.memoryId === next.memoryId && current.voiceName === next.voiceName ? current : next,
    );
    setPendingStart(true);
  }, []);
  const { connect } = voice;
  useEffect(() => {
    if (!pendingStart) return;
    setPendingStart(false);
    void connect();
  }, [connect, pendingStart]);

  // The call starts from the main app, so a plan that doesn't include voice opens the
  // upgrade sheet there. On the voice page, the page closes itself and opens it.
  const failureKind = voice.connectionFailure?.kind;
  useEffect(() => {
    if (failureKind !== 'upgrade-required' || pathnameRef.current === VOICE_CALL_PATH) return;
    void disconnect();
    useUiStore.getState().openSheet('upgrade-prompt', { returnPath: '/(tabs)/chat' });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [failureKind]);

  const value = useMemo(
    () => ({ voice, configure, config, startCall, callBlocked, requestCall, openCall }),
    [voice, configure, config, startCall, callBlocked, requestCall, openCall],
  );
  return <VoiceCallContext.Provider value={value}>{children}</VoiceCallContext.Provider>;
}

export function useVoiceCall(): VoiceCallContextValue {
  const context = useContext(VoiceCallContext);
  if (!context) throw new Error('useVoiceCall must be used inside VoiceCallProvider');
  return context;
}