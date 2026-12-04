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
  releaseRecordingSession,
  type SegmentRecorder,
  type SegmentRecorderEvents,
} from '@/features/recording/segment-recorder';
import { isPermissionGranted, type PermissionLike } from '@/lib/permission-recovery';
import { logger } from '@/lib/logger';
import { MICROPHONE_IN_CALL_MESSAGE, microphoneBusyMessage, noteRecordingHolder } from '@/features/chat/call-availability';
import { useFeedAudioPlaybackStore } from '@/store/audio-playback.store';

type Phase = 'idle' | 'starting' | 'recording' | 'transcribing';

export const START_FAILED_MESSAGE = 'The microphone didn’t start. Close other apps using audio, then try again.';
export const MIC_BUSY_MESSAGE = 'The microphone is busy with a call. End the call, then record.';
export const ALREADY_RECORDING_MESSAGE = 'You’re already recording. Stop that recording, then start this one.';
export const LOW_STORAGE_MESSAGE = 'Your phone is almost out of space. Free up some room to record.';
export const STORAGE_FULL_MESSAGE = 'Your phone ran out of space, so recording stopped. What was recorded is kept.';

/** Don't start a take with less free space than this; stop one that falls below the floor. */
const MIN_FREE_BYTES_TO_START = 100 * 1024 * 1024;
const MIN_FREE_BYTES_WHILE_RECORDING = 20 * 1024 * 1024;
const LEVEL_BARS = 32;
const DURATION_POLL_MS = 250;
/** Free space is checked every this many duration polls (10 s). */
const SPACE_CHECK_EVERY = 40;
/** Recording, but no audio at all (not even silence) reached the file for this long: the microphone stopped. */
const STALL_MS = 10_000;
/** While the microphone is stopped by something else, try to get it back this often. */
const RECOVERY_RETRY_MS = 3_000;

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
 * Phone calls, Siri and alarms pause the take and it resumes when they end, whether or
 * not iOS suggests resuming. A watchdog checks that audio keeps reaching the file; if the
 * microphone stops for any other reason the take shows as paused and the recorder is
 * restarted into the same take. With `background` the take carries on with the app in the
 * background or the phone locked; without it, leaving the app pauses the take (nothing is
 * lost).
 *
 * The timer is the time spent recording by the clock, pauses excluded, so it counts up
 * one second at a time; the file's own length can lag it by a fraction of a second.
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
  /** Recording time by the clock: what ran before the last pause, and when it last resumed. */
  const clock = useRef<{ banked: number; since: number | null }>({ banked: 0, since: null });
  /** The watchdog's view: the file's length at its last growth, and recovery attempts. */
  const watch = useRef({ lastNative: -1, lastProgressAt: 0, lastAttemptAt: 0, attempts: 0 });
  /** A call or Siri holds the microphone (began, not yet ended): wait for it to end. */
  const interrupted = useRef(false);
  /** Segments of recorders replaced mid-take, oldest first. */
  const priorPaths = useRef<string[]>([]);
  const eventsRef = useRef<SegmentRecorderEvents | null>(null);
  const restarting = useRef<Promise<void> | null>(null);
  const recoverRef = useRef<(attempt: number) => Promise<void>>(async () => {});

  const elapsed = useCallback(() => {
    const { banked, since } = clock.current;
    return (banked + (since === null ? 0 : Date.now() - since)) / 1000;
  }, []);
  const runClock = useCallback((running: boolean) => {
    const c = clock.current;
    if (running && c.since === null) {
      c.since = Date.now();
      // Paused time isn't a stall: the watchdog waits afresh.
      watch.current.lastProgressAt = c.since;
    } else if (!running && c.since !== null) {
      c.banked += Date.now() - c.since;
      c.since = null;
    }
  }, []);
  const setPaused = useCallback((next: boolean) => {
    pausedRef.current = next;
    runClock(!next && phaseRef.current === 'recording');
    if (mounted.current) setPausedState(next);
  }, [runClock]);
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
    // A take handed off by the cleanup below (the account changed, e.g. a logout) leaves
    // this hook idle: show it so.
    if (phaseRef.current === 'idle') { setPhase('idle'); setPausedState(false); setSeconds(0); }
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
      const prior = priorPaths.current;
      engine.current = null;
      const wasTaking = phaseRef.current === 'recording' || phaseRef.current === 'starting';
      // Nothing of this take stays live here: the watchdog must not restart it, and a new
      // account starts clean. The take itself is finished below and kept for its owner.
      if (wasTaking) {
        phaseRef.current = 'idle'; takeId.current = null; priorPaths.current = []; eventsRef.current = null;
        pausedRef.current = false; pausedBySystem.current = false; interrupted.current = false;
        clock.current = { banked: 0, since: null };
      }
      if (id && wasTaking) {
        void (live ? live.stop() : Promise.resolve([] as string[]))
          .then(async (paths) => {
            if (live) live.release(); else if (prior.length) releaseRecordingSession();
            const finished = await finishTake(id, [...prior, ...paths]);
            if (finished) await AsyncStorage.setItem(storageKey, finished);
            await clearJournal(owner);
          })
          // The journal stays, so the next launch rebuilds the take from its segments.
          .catch((cause) => { live?.release(); logger.handledError('Failed to keep a story recording on close', cause); });
      } else {
        live?.release();
      }
    };
  }, [offer, owner, session, storageKey]);

  // While recording, the microphone is this take's: calls, dictation and narration wait.
  useEffect(() => {
    if (phase !== 'recording') return;
    noteRecordingHolder(true);
    return () => noteRecordingHolder(false);
  }, [phase]);

  // Recording clock, the watchdog, and a stop before the phone runs out of space.
  useEffect(() => {
    if (phase !== 'recording') return;
    let polls = 0;
    const w = watch.current;
    const timer = setInterval(() => {
      const now = Date.now();
      setSeconds(elapsed());
      const live = engine.current;
      const native = live ? live.seconds() : -1;
      if (live && native > w.lastNative + 0.05) {
        w.lastNative = native; w.lastProgressAt = now; w.attempts = 0;
        // Audio is reaching the file again after a call, Siri or a stall.
        if (pausedBySystem.current) { pausedBySystem.current = false; interrupted.current = false; setPaused(false); }
      } else if (!pausedRef.current && now - w.lastProgressAt > STALL_MS) {
        logger.handledError('Story recording stalled', new Error(`No audio for ${STALL_MS} ms`));
        pausedBySystem.current = true; setPaused(true);
      }
      if (pausedBySystem.current && !interrupted.current && now - w.lastAttemptAt > RECOVERY_RETRY_MS) {
        w.lastAttemptAt = now; w.attempts += 1;
        void recoverRef.current(w.attempts);
      }
      polls += 1;
      if (polls % SPACE_CHECK_EVERY === 0 && freeBytes() < MIN_FREE_BYTES_WHILE_RECORDING) {
        void stopRef.current().then(() => { if (mounted.current) setError(STORAGE_FULL_MESSAGE); });
      }
    }, DURATION_POLL_MS);
    return () => clearInterval(timer);
  }, [elapsed, phase, setPaused]);

  /** Replaces the recorder with a new one writing into the same take. */
  const restartRecorder = useCallback(async () => {
    const id = takeId.current;
    const events = eventsRef.current;
    if (!id || !events || restarting.current) return;
    const run = (async () => {
      const old = engine.current;
      engine.current = null;
      if (old) {
        try { priorPaths.current.push(...await old.stop()); } catch (cause) {
          logger.handledError('Failed to stop a stalled story recorder', cause);
        }
        old.release({ keepSession: true });
      }
      const next = createSegmentRecorder(id, events);
      try {
        await next.start();
      } catch (cause) {
        next.release({ keepSession: true });
        logger.handledError('Failed to restart a stalled story recorder', cause);
        return;
      }
      engine.current = next;
      watch.current.lastNative = -1;
      // The person paused while it restarted: hold the new recorder too.
      if (pausedRef.current && !pausedBySystem.current) { try { next.pause(); } catch { /* Released. */ } }
    })();
    restarting.current = run;
    try { await run; } finally { restarting.current = null; }
  }, []);

  /**
   * Gets the microphone back while the take is paused by the system. Odd attempts (and any
   * in the background, where iOS won't start a new recorder) restart the audio under the
   * same recorder; even ones in the foreground replace the recorder.
   */
  recoverRef.current = async (attempt: number) => {
    if (phaseRef.current !== 'recording' || !pausedBySystem.current || restarting.current) return;
    const live = engine.current;
    const foreground = AppState.currentState === 'active';
    if (live && (attempt % 2 === 1 || !foreground)) {
      try { live.resume(); } catch { /* Released. */ }
      return;
    }
    if (foreground) await restartRecorder();
  };

  // Back in the app with the take held by the system: try to get the microphone back now.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active' || phaseRef.current !== 'recording' || !pausedBySystem.current) return;
      interrupted.current = false;
      const w = watch.current;
      w.lastAttemptAt = Date.now(); w.attempts = 1;
      void recoverRef.current(1);
    });
    return () => subscription.remove();
  }, []);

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
    if (restarting.current) await restarting.current.catch(() => {});
    const live = engine.current;
    const id = takeId.current;
    try {
      if (!id) throw new Error('Could not find the recording. Please try again.');
      runClock(false);
      recordedSeconds.current = Math.round(elapsed());
      // A recorder that won't stop cleanly still left its finished segments on disk.
      let paths: string[] | null = [];
      if (live) {
        paths = await live.stop().catch((cause) => { logger.handledError('Story recorder did not stop cleanly', cause); return null; });
        live.release();
      } else if (priorPaths.current.length) {
        releaseRecordingSession();
      }
      engine.current = null;
      setPaused(false); pausedBySystem.current = false; interrupted.current = false;
      const segments = paths === null ? [] : [...priorPaths.current, ...paths];
      priorPaths.current = [];
      const uri = await finishTake(id, segments.length ? segments : undefined);
      if (!uri) throw new Error('Nothing was recorded. Please try again.');
      session.retain(uri);
      takeId.current = null;
      // Kept under storageKey before the journal goes, so a crash in between loses nothing.
      // If storage refuses (a locked phone), the journal still leads to the finished file.
      try {
        await AsyncStorage.setItem(storageKey, uri);
        await clearJournal(owner);
      } catch (cause) {
        logger.handledError('Could not note a finished story recording', cause);
      }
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
  }, [elapsed, owner, retry, runClock, session, setPaused, storageKey, transition]);
  stopRef.current = stop;

  const start = useCallback(async () => {
    // Wait for the launch check: a new take must not overwrite a recovered one.
    if (phaseRef.current !== 'idle' || session.uri || !readyRef.current) return false;
    // A call (including a WebRTC one the audio library can't see) or another take has the
    // microphone: taking it would cut that one off.
    const busy = microphoneBusyMessage();
    if (busy) {
      if (mounted.current) setError(busy === MICROPHONE_IN_CALL_MESSAGE ? MIC_BUSY_MESSAGE : ALREADY_RECORDING_MESSAGE);
      return false;
    }
    transition('starting'); setError(null);
    try {
      const permission = await AudioModule.requestRecordingPermissionsAsync();
      if (!mounted.current || (phaseRef.current as Phase) !== 'starting') return false;
      if (!isPermissionGranted(permission)) { callbacks.current.onPermissionDenied(permission); transition('idle'); return false; }
      if (freeBytes() < MIN_FREE_BYTES_TO_START) {
        if (mounted.current) setError(LOW_STORAGE_MESSAGE);
        transition('idle'); return false;
      }
      // A story playing aloud would be recorded too.
      useFeedAudioPlaybackStore.getState().stop();
      const id = newRecordingId();
      // Journal first: if anything after this point dies, the next launch finds the take.
      await writeJournal(owner, { id, startedAt: Date.now() });
      takeId.current = id;
      priorPaths.current = [];
      interrupted.current = false;
      const events: SegmentRecorderEvents = {
        onLevel: (level: number) => {
          if (!mounted.current || pausedRef.current) return;
          setLevels((previous) => [...previous.slice(1), level]);
        },
        onError: (message: string) => {
          logger.handledError('Story recorder error', new Error(message));
          // Keep what was recorded rather than lose it with the failing recorder.
          void stopRef.current();
        },
        onInterruption: ({ began }) => {
          if (phaseRef.current !== 'recording') return;
          if (began) {
            // Paused by the person: theirs to resume.
            if (pausedRef.current && !pausedBySystem.current) return;
            interrupted.current = true;
            pausedBySystem.current = true; setPaused(true);
            try { engine.current?.pause(); } catch { /* Released. */ }
          } else if (pausedBySystem.current) {
            // The call or Siri is over: carry on recording. iOS's `shouldResume` is about
            // playback; a take someone left running should keep going. The watchdog
            // un-pauses once audio arrives, and replaces the recorder if it doesn't.
            interrupted.current = false;
            const w = watch.current;
            w.lastAttemptAt = Date.now(); w.attempts = 1;
            try { engine.current?.resume(); } catch { /* Released. */ }
          }
        },
      };
      eventsRef.current = events;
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
      setLevels(Array(LEVEL_BARS).fill(0)); setSeconds(0); pausedBySystem.current = false;
      clock.current = { banked: 0, since: null };
      watch.current = { lastNative: -1, lastProgressAt: Date.now(), lastAttemptAt: 0, attempts: 0 };
      transition('recording');
      setPaused(false);
      return true;
    } catch (cause) {
      logger.handledError('Failed to start story recording', cause);
      const id = takeId.current;
      if (id) { deleteSegments(id); await clearJournal(owner).catch(() => {}); takeId.current = null; }
      engine.current?.release(); engine.current = null;
      if (mounted.current) {
        // The audio library says another recorder is running: a Gemini call, or another take.
        const busyMessage = microphoneBusyMessage() === MICROPHONE_IN_CALL_MESSAGE ? MIC_BUSY_MESSAGE : ALREADY_RECORDING_MESSAGE;
        setError(cause instanceof Error && cause.message === MICROPHONE_BUSY ? busyMessage : START_FAILED_MESSAGE);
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
    if (pausedBySystem.current) {
      // Held by the system: try to get the microphone back now. It shows as recording
      // again once audio arrives.
      interrupted.current = false;
      const w = watch.current;
      w.lastAttemptAt = Date.now(); w.attempts = 1;
      void recoverRef.current(engine.current ? 1 : 2);
      return;
    }
    try { engine.current?.resume(); pausedBySystem.current = false; setPaused(false); } catch (cause) {
      if (mounted.current) setError(cause instanceof Error ? cause.message : 'Could not resume recording.');
    }
  }, [setPaused]);

  const cancel = useCallback(async () => {
    if (phaseRef.current === 'transcribing') { session.cancelRequest(); setCanRetry(Boolean(session.uri)); transition('idle'); return; }
    transition('idle');
    if (restarting.current) await restarting.current.catch(() => {});
    const live = engine.current;
    const id = takeId.current;
    engine.current = null; takeId.current = null;
    try { await live?.stop(); } catch { /* Already stopped. */ }
    if (live) live.release(); else if (priorPaths.current.length) releaseRecordingSession();
    priorPaths.current = [];
    setPaused(false); pausedBySystem.current = false; interrupted.current = false;
    clock.current = { banked: 0, since: null };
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
    ready, isPaused: paused, duration: Math.floor(seconds), elapsed, levels, error, canRetry,
    start, stop, pause, resume, cancel, retry, discard };
}
