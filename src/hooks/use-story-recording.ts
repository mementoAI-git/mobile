import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { AudioModule } from 'expo-audio';
import { File, Paths } from 'expo-file-system';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTranscribeRecording } from '@/hooks/mutations/use-transcribe-recording';
import { RecordingTranscription } from '@/features/editor/recording-transcription';
import {
  clearJournal,
  deleteSegments,
  finishTake,
  newRecordingId,
  readJournal,
  writeJournal,
} from '@/features/recording/recording-journal';
import {
  MICROPHONE_BUSY,
  createSegmentRecorder,
  isNativeRecordingOngoing,
  type SegmentRecorder,
} from '@/features/recording/segment-recorder';
import { isPermissionGranted, type PermissionLike } from '@/lib/permission-recovery';
import { logger } from '@/lib/logger';

type Phase = 'idle' | 'starting' | 'recording' | 'transcribing';

export const START_FAILED_MESSAGE = 'The microphone didn’t start. Close other apps using audio, then try again.';
export const MIC_BUSY_MESSAGE = 'The microphone is busy with a call. End the call, then record.';
export const LOW_STORAGE_MESSAGE = 'Your phone is almost out of space. Free up some room to record.';
export const STORAGE_FULL_MESSAGE = 'Your phone ran out of space, so recording stopped. What was recorded is kept.';

/** Don't start a take with less free space than this; stop one that falls below the floor. */
const MIN_FREE_BYTES_TO_START = 100 * 1024 * 1024;
const MIN_FREE_BYTES_WHILE_RECORDING = 20 * 1024 * 1024;
const LEVEL_BARS = 32;
const DURATION_POLL_MS = 250;
/** Free space is checked every this many duration polls (10 s). */
const SPACE_CHECK_EVERY = 40;

function freeBytes(): number {
  try { return Paths.availableDiskSpace; } catch { return Number.POSITIVE_INFINITY; }
}

function timeOfDay(ms: number): string {
  return new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

/**
 * Records a story from the microphone, crash-safe. The take is written in finished
 * segments with a journal entry saved before recording starts (see recording-journal.ts),
 * so a killed or crashed app loses at most about a minute: the next launch rebuilds the
 * take and offers it back. With `onRecording`, the finished file is handed over as is (the
 * editor attaches it, the Overview recorder saves it); otherwise it is transcribed and the
 * text goes to `onTranscript`. Either way a failed hand-off keeps the file for retry.
 *
 * Phone calls, Siri and alarms pause the take and it resumes when they end. With
 * `background` the take carries on with the app in the background or the phone locked;
 * without it, leaving the app pauses the take (nothing is lost).
 */
export function useStoryRecording({ owner, onTranscript, onRecording, onPermissionDenied, background = false }: {
  owner: string;
  /** Keep recording when the app goes to the background or the phone locks. */
  background?: boolean;
  onTranscript?: (text: string) => Promise<void>;
  /** Receives the recording file and its length in seconds. Throw to keep it for retry. */
  onRecording?: (uri: string, seconds: number) => Promise<void>;
  onPermissionDenied: (permission: PermissionLike) => void;
}) {
  const { mutateAsync: transcribe } = useTranscribeRecording();

  const session = useRef(new RecordingTranscription()).current;
  const engine = useRef<SegmentRecorder | null>(null);
  const takeId = useRef<string | null>(null);
  const mounted = useRef(true);
  const phaseRef = useRef<Phase>('idle');
  const callbacks = useRef({ onTranscript, onRecording, onPermissionDenied, transcribe });
  callbacks.current = { onTranscript, onRecording, onPermissionDenied, transcribe };
  /** Length of the last finished recording; unknown (0) for one restored from a previous session. */
  const recordedSeconds = useRef(0);
  const [phase, setPhase] = useState<Phase>('idle');
  const [error, setError] = useState<string | null>(null);
  const [canRetry, setCanRetry] = useState(false);
  /** False until the check for a recording kept from a previous session has finished. */
  const [ready, setReady] = useState(false);
  const readyRef = useRef(false);
  const [levels, setLevels] = useState<number[]>(() => Array(LEVEL_BARS).fill(0));
  const [seconds, setSeconds] = useState(0);
  const pausedRef = useRef(false);
  /** Paused by a call or Siri (resumes by itself), not by the person. */
  const pausedBySystem = useRef(false);
  const [paused, setPausedState] = useState(false);
  const setPaused = useCallback((next: boolean) => { pausedRef.current = next; if (mounted.current) setPausedState(next); }, []);
  const storageKey = `story-recording:${owner}`;
  const transition = useCallback((next: Phase) => { phaseRef.current = next; if (mounted.current) setPhase(next); }, []);
  const stopRef = useRef<() => Promise<void>>(async () => {});

  /** Offers a kept recording (after a failed save, or rebuilt after the app closed). */
  const offer = useCallback((uri: string, message: string) => {
    session.retain(uri);
    setCanRetry(true);
    setError(message);
  }, [session]);

  // Launch: a finished take waiting to be saved, or a take cut off when the app closed.
  useEffect(() => {
    mounted.current = true;
    let active = true;
    const kept = (recovered: boolean, startedAt?: number) => {
      const what = callbacks.current.onRecording ? 'add' : 'transcribe';
      return recovered
        ? `Memento closed while you were recording${startedAt ? ` at ${timeOfDay(startedAt)}` : ''}. Your recording is saved and ready to ${what}.`
        : `Your previous recording is saved and ready to ${what}.`;
    };
    (async () => {
      const uri = await AsyncStorage.getItem(storageKey);
      if (uri) {
        if (new File(uri).exists) {
          if (active && phaseRef.current === 'idle') offer(uri, kept(false));
          return;
        }
        await AsyncStorage.removeItem(storageKey);
      }
      const journal = await readJournal(owner);
      // A recorder still running natively (a voice call) isn't a cut-off take of ours.
      if (!journal || isNativeRecordingOngoing()) return;
      const recovered = await finishTake(journal.id);
      if (recovered) {
        await AsyncStorage.setItem(storageKey, recovered);
        // Kept under storageKey either way: offered now, or on the next mount.
        if (active && phaseRef.current === 'idle') offer(recovered, kept(true, journal.startedAt));
      }
      await clearJournal(owner);
    })()
      .catch((cause) => logger.handledError('Failed to restore a story recording', cause))
      .finally(() => { readyRef.current = true; if (active) setReady(true); });

    return () => {
      active = false; mounted.current = false; session.cancelRequest();
      // Closing mid-take keeps it: stop, rebuild the file and leave it for the next mount.
      const live = engine.current;
      const id = takeId.current;
      engine.current = null;
      if (live && id && (phaseRef.current === 'recording' || phaseRef.current === 'starting')) {
        void live.stop()
          .then(async (paths) => {
            live.release();
            const finished = await finishTake(id, paths);
            if (finished) await AsyncStorage.setItem(storageKey, finished);
            await clearJournal(owner);
          })
          // The journal stays, so the next launch rebuilds the take from its segments.
          .catch((cause) => { live.release(); logger.handledError('Failed to keep a story recording on close', cause); });
      } else {
        live?.release();
      }
    };
  }, [offer, owner, session, storageKey]);

  // Recording clock, and a stop before the phone runs out of space.
  useEffect(() => {
    if (phase !== 'recording') return;
    let polls = 0;
    const timer = setInterval(() => {
      const live = engine.current;
      if (!live) return;
      setSeconds(live.seconds());
      polls += 1;
      if (polls % SPACE_CHECK_EVERY === 0 && freeBytes() < MIN_FREE_BYTES_WHILE_RECORDING) {
        void stopRef.current().then(() => { if (mounted.current) setError(STORAGE_FULL_MESSAGE); });
      }
    }, DURATION_POLL_MS);
    return () => clearInterval(timer);
  }, [phase]);

  // Without `background`, leaving the app pauses the take instead of recording on.
  useEffect(() => {
    if (background) return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active' || phaseRef.current !== 'recording' || pausedRef.current) return;
      try { engine.current?.pause(); setPaused(true); } catch { /* Recorder already released. */ }
    });
    return () => subscription.remove();
  }, [background, setPaused]);

  const retry = useCallback(async () => {
    if (phaseRef.current !== 'idle') return;
    transition('transcribing'); setError(null); setCanRetry(false);
    try {
      // A take whose segments couldn't be joined at Stop: try again now.
      if (!session.uri) {
        const journal = await readJournal(owner);
        const rebuilt = journal ? await finishTake(journal.id) : null;
        if (!rebuilt) throw new Error('Could not find the recording. Please record again.');
        await AsyncStorage.setItem(storageKey, rebuilt);
        await clearJournal(owner);
        session.retain(rebuilt);
      }
      const uri = session.uri!;
      const { onRecording: deliverAudio } = callbacks.current;
      const success = deliverAudio
        ? await deliverAudio(uri, recordedSeconds.current).then(() => true)
        : await session.run((file, signal) => callbacks.current.transcribe({ uri: file, signal }), async text => {
          if (!mounted.current) throw new Error('The editor closed. Your recording is saved.');
          await callbacks.current.onTranscript?.(text);
        });
      if (success && deliverAudio) session.uri = null;
      if (success) {
        // The text is already inserted. Cleanup must not hold the editor in its busy state.
        if (mounted.current) { setCanRetry(false); transition('idle'); }
        void AsyncStorage.removeItem(storageKey).catch(() => {}).then(() => {
          try { new File(uri).delete(); } catch { /* The transcript is already retained. */ }
        });
      }
    } catch (cause) {
      const fallback = callbacks.current.onRecording
        ? 'Could not add the recording. It is saved for retry.'
        : 'Could not transcribe. Your recording is saved for retry.';
      if (mounted.current) setError(cause instanceof Error ? cause.message : fallback);
    } finally {
      if (mounted.current) { setCanRetry(Boolean(session.uri)); transition('idle'); }
    }
  }, [owner, session, storageKey, transition]);

  const stop = useCallback(async () => {
    if (phaseRef.current !== 'recording') return;
    transition('transcribing');
    const live = engine.current;
    const id = takeId.current;
    try {
      if (!live || !id) throw new Error('Could not find the recording. Please try again.');
      recordedSeconds.current = Math.round(live.seconds());
      const paths = await live.stop();
      live.release(); engine.current = null;
      setPaused(false); pausedBySystem.current = false;
      const uri = await finishTake(id, paths);
      if (!uri) throw new Error('Nothing was recorded. Please try again.');
      // Kept under storageKey before the journal goes, so a crash in between loses nothing.
      await AsyncStorage.setItem(storageKey, uri);
      await clearJournal(owner);
      takeId.current = null;
      session.retain(uri);
    } catch (cause) {
      logger.handledError('Failed to finish story recording', cause);
      if (mounted.current) {
        setError(cause instanceof Error ? cause.message : 'Could not finish recording.');
        // Segments that couldn't be joined stay under the journal; Retry joins them again.
        setCanRetry(Boolean(session.uri) || Boolean(id));
      }
      transition('idle'); return;
    }
    transition('idle');
    if (mounted.current) await retry();
  }, [owner, retry, session, setPaused, storageKey, transition]);
  stopRef.current = stop;

  const start = useCallback(async () => {
    // Wait for the launch check: a new take must not overwrite a recovered one.
    if (phaseRef.current !== 'idle' || session.uri || !readyRef.current) return false;
    transition('starting'); setError(null);
    try {
      const permission = await AudioModule.requestRecordingPermissionsAsync();
      if (!mounted.current || (phaseRef.current as Phase) !== 'starting') return false;
      if (!isPermissionGranted(permission)) { callbacks.current.onPermissionDenied(permission); transition('idle'); return false; }
      if (freeBytes() < MIN_FREE_BYTES_TO_START) {
        if (mounted.current) setError(LOW_STORAGE_MESSAGE);
        transition('idle'); return false;
      }
      const id = newRecordingId();
      // Journal first: if anything after this point dies, the next launch finds the take.
      await writeJournal(owner, { id, startedAt: Date.now() });
      takeId.current = id;
      const events = {
        onLevel: (level: number) => {
          if (!mounted.current || pausedRef.current) return;
          setLevels((previous) => [...previous.slice(1), level]);
        },
        onError: (message: string) => {
          logger.handledError('Story recorder error', new Error(message));
          // Keep what was recorded rather than lose it with the failing recorder.
          void stopRef.current();
        },
        onInterruption: ({ began, shouldResume }: { began: boolean; shouldResume: boolean }) => {
          if (phaseRef.current !== 'recording') return;
          if (began) {
            if (pausedRef.current) return;
            try { engine.current?.pause(); pausedBySystem.current = true; setPaused(true); } catch { /* Released. */ }
          } else if (pausedBySystem.current && shouldResume) {
            try { engine.current?.resume(); pausedBySystem.current = false; setPaused(false); } catch { /* Released. */ }
          }
        },
      };
      // iOS can refuse the audio session for a moment (right after a sheet opens, a call
      // ends or other audio stops), so a failed start is retried once after a short pause.
      let recorder: SegmentRecorder | null = null;
      for (let attempt = 0; attempt < 2 && !recorder; attempt += 1) {
        const candidate = createSegmentRecorder(id, events);
        try {
          await candidate.start();
          recorder = candidate;
        } catch (cause) {
          candidate.release();
          // A call holds the microphone: retrying won't help.
          if (attempt === 1 || (cause instanceof Error && cause.message === MICROPHONE_BUSY)) throw cause;
          await new Promise<void>((resolve) => setTimeout(resolve, 400));
        }
      }
      engine.current = recorder;
      if (!mounted.current || (phaseRef.current as Phase) !== 'starting') {
        // Closed while starting: keep nothing half-made.
        await recorder?.stop().catch(() => []);
        recorder?.release(); engine.current = null;
        deleteSegments(id); await clearJournal(owner); takeId.current = null;
        return false;
      }
      setLevels(Array(LEVEL_BARS).fill(0)); setSeconds(0); setPaused(false); pausedBySystem.current = false;
      transition('recording');
      return true;
    } catch (cause) {
      logger.handledError('Failed to start story recording', cause);
      const id = takeId.current;
      if (id) { deleteSegments(id); await clearJournal(owner).catch(() => {}); takeId.current = null; }
      engine.current?.release(); engine.current = null;
      if (mounted.current) {
        setError(cause instanceof Error && cause.message === MICROPHONE_BUSY ? MIC_BUSY_MESSAGE : START_FAILED_MESSAGE);
      }
      transition('idle'); return false;
    }
  }, [owner, session, setPaused, transition]);

  /** Holds the take without finishing it; `resume` carries on recording into the same take. */
  const pause = useCallback(() => {
    if (phaseRef.current !== 'recording' || pausedRef.current) return;
    try { engine.current?.pause(); pausedBySystem.current = false; setPaused(true); } catch { /* Released. */ }
  }, [setPaused]);

  const resume = useCallback(() => {
    if (phaseRef.current !== 'recording' || !pausedRef.current) return;
    try { engine.current?.resume(); pausedBySystem.current = false; setPaused(false); } catch (cause) {
      if (mounted.current) setError(cause instanceof Error ? cause.message : 'Could not resume recording.');
    }
  }, [setPaused]);

  const cancel = useCallback(async () => {
    if (phaseRef.current === 'transcribing') { session.cancelRequest(); setCanRetry(Boolean(session.uri)); transition('idle'); return; }
    transition('idle');
    const live = engine.current;
    const id = takeId.current;
    engine.current = null; takeId.current = null;
    try { await live?.stop(); } catch { /* Already stopped. */ }
    live?.release();
    setPaused(false); pausedBySystem.current = false;
    if (id) { deleteSegments(id); await clearJournal(owner).catch(() => {}); }
    if (mounted.current) setError(null);
  }, [owner, session, setPaused, transition]);

  const discard = useCallback(async () => {
    if (phaseRef.current !== 'idle') return;
    const uri = session.uri;
    session.cancelRequest(); session.uri = null;
    await AsyncStorage.removeItem(storageKey).catch(() => {});
    const journal = await readJournal(owner);
    if (journal) { deleteSegments(journal.id); await clearJournal(owner).catch(() => {}); }
    if (uri) { try { new File(uri).delete(); } catch { /* Already removed. */ } }
    if (mounted.current) { setCanRetry(false); setError(null); }
  }, [owner, session, storageKey]);

  return { phase, isRecording: phase === 'recording', isStarting: phase === 'starting', isTranscribing: phase === 'transcribing',
    ready, isPaused: paused, duration: Math.floor(seconds), levels, error, canRetry,
    start, stop, pause, resume, cancel, retry, discard };
}
