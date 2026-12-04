import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import {
  CALL_DURING_RECORDING_MESSAGE,
  CALL_ENDING_MESSAGE,
  CALL_IN_PROGRESS_MESSAGE,
  MICROPHONE_IN_CALL_MESSAGE,
  MICROPHONE_RECORDING_MESSAGE,
  callBlockReason,
  freeVoiceUsedUp,
  microphoneBusyMessage,
  noteRecordingHolder,
  setMicrophoneHolder,
  useMicrophoneStore,
} from './call-availability';

const idle = { isConnected: false, isConnecting: false, isEnding: false };

describe('one call at a time', () => {
  test('a call can start when nothing holds the microphone', () => {
    expect(callBlockReason(idle, false)).toBeNull();
  });
  test('not while a call is connecting or live', () => {
    expect(callBlockReason({ ...idle, isConnecting: true }, false)).toBe(CALL_IN_PROGRESS_MESSAGE);
    expect(callBlockReason({ ...idle, isConnected: true }, false)).toBe(CALL_IN_PROGRESS_MESSAGE);
  });
  test('not while the last call is still hanging up', () => {
    expect(callBlockReason({ ...idle, isConnected: true, isEnding: true }, false)).toBe(CALL_ENDING_MESSAGE);
  });
  test('not during a story recording', () => {
    expect(callBlockReason(idle, true)).toBe(CALL_DURING_RECORDING_MESSAGE);
  });
});

describe('every way into a call checks first', () => {
  const read = (file: string) => readFileSync(file, 'utf8');
  test('Talk and Voice buttons open the call through the guard', () => {
    for (const file of [
      'app/(tabs)/overview/index.tsx',
      'app/(tabs)/stories/index.tsx',
      'app/settings/index.tsx',
      'src/components/overview/OverviewCaptureCard.tsx',
    ]) {
      expect(read(file)).not.toContain("router.push('/voice-call')");
      expect(read(file)).toContain('openCall');
    }
  });
  test('the chat call button is dimmed and checks before preparing a call', () => {
    const chat = read('src/screens/ChatScreen.tsx');
    expect(chat).toContain('callUnavailable={Boolean(callBlocked)}');
    const handler = chat.slice(chat.indexOf('const handleVoiceCall = useCallback'));
    expect(handler.indexOf('if (!requestCall()) return;')).toBeLessThan(handler.indexOf('voiceCall.prefetch('));
  });
  test('starting a call never swaps a live call’s conversation', () => {
    const provider = read('src/hooks/use-voice-call.tsx');
    const start = provider.slice(provider.indexOf('const startCall = useCallback'));
    expect(start.indexOf('if (callBlockedRef.current) return;')).toBeLessThan(start.indexOf('setConfig('));
  });
});

describe('one thing on the microphone at a time', () => {
  test('a call or any recording holds it; recordings are counted', () => {
    useMicrophoneStore.setState({ call: false, recordings: 0 });
    expect(microphoneBusyMessage()).toBeNull();
    setMicrophoneHolder('call', true);
    expect(microphoneBusyMessage()).toBe(MICROPHONE_IN_CALL_MESSAGE);
    setMicrophoneHolder('call', false);
    noteRecordingHolder(true);
    noteRecordingHolder(true);
    noteRecordingHolder(false);
    expect(microphoneBusyMessage()).toBe(MICROPHONE_RECORDING_MESSAGE);
    noteRecordingHolder(false);
    noteRecordingHolder(false); // Never below zero.
    expect(useMicrophoneStore.getState().recordings).toBe(0);
    expect(microphoneBusyMessage()).toBeNull();
  });
  test('free minutes count as used up only when the fetched usage says so', () => {
    expect(freeVoiceUsedUp(undefined)).toBe(false);
    expect(freeVoiceUsedUp({ freeLimitSeconds: null, freeLeftSeconds: null })).toBe(false); // Pro.
    expect(freeVoiceUsedUp({ freeLimitSeconds: 3600, freeLeftSeconds: 60 })).toBe(false);
    expect(freeVoiceUsedUp({ freeLimitSeconds: 3600, freeLeftSeconds: 0 })).toBe(true);
  });
  test('recorders, dictation and narration all check the microphone first', () => {
    const read = (file: string) => readFileSync(file, 'utf8');
    const recorder = read('src/hooks/use-story-recording.ts');
    const start = recorder.slice(recorder.indexOf('const start = useCallback'));
    expect(start.indexOf('microphoneBusyMessage()')).toBeLessThan(start.indexOf('requestRecordingPermissionsAsync'));
    expect(recorder).toContain('noteRecordingHolder(true)');
    expect(recorder).toContain('useFeedAudioPlaybackStore.getState().stop()');
    expect(read('src/hooks/use-voice-to-text.ts')).toContain('const busy = microphoneBusyMessage();');
    expect(read('src/hooks/use-spoken-replies.ts')).toContain('const voiceActive = callActive || microphoneHeld;');
    expect(read('src/hooks/use-voice-call.tsx')).toContain('const microphoneInUse = active || recordingHolding;');
  });
});
