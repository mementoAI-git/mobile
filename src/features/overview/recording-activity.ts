import { useEffect, useRef } from 'react';

/**
 * While a take runs the card is refreshed this often. Each refresh pushes the card's
 * stale date out (45 s natively), so a killed app's card turns into "Recording
 * stopped" instead of a timer that keeps counting.
 */
export const RECORDING_ACTIVITY_HEARTBEAT_MS = 15_000;
import { Platform } from 'react-native';

export type RecordingActivityAction = 'togglePause' | 'stop';
type Subscription = { remove(): void };

export interface RecordingActivityAdapter {
  start(elapsedSeconds: number, isPaused: boolean): Promise<void>;
  update(elapsedSeconds: number, isPaused: boolean): Promise<void>;
  end(): Promise<void>;
  onAction(listener: (action: RecordingActivityAction) => void): Subscription;
  /** Asks iOS for time to finish an upload after the app leaves the screen; returns a key for `endBackgroundTask`. */
  beginBackgroundTask(): number | null;
  endBackgroundTask(key: number): void;
}

type RecordingActivityNativeModule = {
  isSupported(): boolean;
  startRecording(elapsed: number, isPaused: boolean): Promise<void>;
  updateRecording(elapsed: number, isPaused: boolean): Promise<void>;
  endRecording(): Promise<void>;
  beginBackgroundTask(): number;
  endBackgroundTask(key: number): void;
  addListener(eventName: 'onRecordingAction', listener: (event: { action: string }) => void): Subscription;
};

function isRecordingActivityAction(action: string): action is RecordingActivityAction {
  return action === 'togglePause' || action === 'stop';
}

/**
 * The recording card on the lock screen and Dynamic Island (iOS 17+, shares the call
 * Live Activity extension). Null on Android, older iOS and builds without the module.
 */
export function createRecordingActivityAdapter(platform: string): RecordingActivityAdapter | null {
  if (platform !== 'ios') return null;
  const { requireOptionalNativeModule } = require('expo') as typeof import('expo');
  const native = requireOptionalNativeModule<RecordingActivityNativeModule>('MementoCallActivity');
  if (!native || typeof native.startRecording !== 'function') return null;
  let supported = false;
  try { supported = native.isSupported(); } catch { /* Treated as unsupported. */ }
  return {
    start: (elapsed, isPaused) => (supported ? native.startRecording(elapsed, isPaused) : Promise.resolve()),
    update: (elapsed, isPaused) => (supported ? native.updateRecording(elapsed, isPaused) : Promise.resolve()),
    end: () => (supported ? native.endRecording() : Promise.resolve()),
    onAction: (listener) => (supported
      ? native.addListener('onRecordingAction', (event) => {
        if (isRecordingActivityAction(event.action)) listener(event.action);
      })
      : { remove() {} }),
    beginBackgroundTask: () => {
      try { return native.beginBackgroundTask(); } catch { return null; }
    },
    endBackgroundTask: (key) => {
      try { native.endBackgroundTask(key); } catch { /* Already finished. */ }
    },
  };
}

let sharedAdapter: RecordingActivityAdapter | null | undefined;
export function getRecordingActivityAdapter(): RecordingActivityAdapter | null {
  if (sharedAdapter === undefined) sharedAdapter = createRecordingActivityAdapter(Platform.OS);
  return sharedAdapter;
}

/**
 * Mirrors a live recording into the Live Activity: shown while recording or paused,
 * updated on pause and resume (the card's timer runs on its own), ended otherwise.
 * Native commands run one at a time, in order; failures never touch the recording.
 */
export class RecordingActivityController {
  private shown = false;
  private lastPaused = false;
  private queue: Promise<void> = Promise.resolve();

  constructor(private readonly adapter: RecordingActivityAdapter | null) {}

  idle(): Promise<void> {
    return this.queue;
  }

  private run(command: (adapter: RecordingActivityAdapter) => Promise<void>): void {
    const adapter = this.adapter;
    if (!adapter) return;
    this.queue = this.queue.then(() => command(adapter)).catch(() => undefined);
  }

  sync(live: boolean, isPaused: boolean, elapsedSeconds: number): void {
    if (!live) {
      if (this.shown) {
        this.shown = false;
        this.run((adapter) => adapter.end());
      }
      return;
    }
    if (!this.shown) {
      this.shown = true;
      this.lastPaused = isPaused;
      this.run((adapter) => adapter.start(elapsedSeconds, isPaused));
      return;
    }
    if (isPaused === this.lastPaused) return;
    this.lastPaused = isPaused;
    this.run((adapter) => adapter.update(elapsedSeconds, isPaused));
  }

  /** Keeps a shown card fresh (see RECORDING_ACTIVITY_HEARTBEAT_MS). */
  heartbeat(isPaused: boolean, elapsedSeconds: number): void {
    if (!this.shown) return;
    this.run((adapter) => adapter.update(elapsedSeconds, isPaused));
  }

  /**
   * Ends a card left over from a previous run of the app (it was killed mid-recording;
   * the take itself is recovered by the recorder). Only when no card is ours.
   */
  clearLeftover(): void {
    if (this.shown) return;
    this.run((adapter) => adapter.end());
  }
}

/**
 * Shows the recording on the lock screen while `live`, and routes the card's
 * Pause/Resume and Stop buttons to the given handlers. Ends the card on unmount.
 */
export function useRecordingActivity({ live, isPaused, getElapsed, onTogglePause, onStop }: {
  live: boolean;
  isPaused: boolean;
  /**
   * Seconds recorded, read when the card is sent. Exact (not rounded), so each refresh
   * restates the same start time and the card's timer never jumps.
   */
  getElapsed: () => number;
  onTogglePause: () => void;
  onStop: () => void;
}) {
  const controller = useRef<RecordingActivityController | null>(null);
  if (!controller.current) controller.current = new RecordingActivityController(getRecordingActivityAdapter());
  const handlers = useRef({ onTogglePause, onStop });
  handlers.current = { onTogglePause, onStop };
  const elapsed = useRef(getElapsed);
  elapsed.current = getElapsed;

  const paused = useRef(isPaused);
  paused.current = isPaused;

  useEffect(() => {
    controller.current?.sync(live, isPaused, elapsed.current());
  }, [isPaused, live]);

  // Heartbeat while the card is up, so it goes stale if the app dies.
  useEffect(() => {
    if (!live) return;
    const timer = setInterval(() => controller.current?.heartbeat(paused.current, elapsed.current()), RECORDING_ACTIVITY_HEARTBEAT_MS);
    return () => clearInterval(timer);
  }, [live]);

  useEffect(() => {
    // A card still on the lock screen at launch belongs to a run that was killed.
    if (!live) controller.current?.clearLeftover();
    const subscription = getRecordingActivityAdapter()?.onAction((action) => {
      if (action === 'togglePause') handlers.current.onTogglePause();
      else handlers.current.onStop();
    });
    const current = controller.current;
    return () => {
      subscription?.remove();
      current?.sync(false, false, 0);
    };
    // Mount only: `live` is read once to tell a fresh launch from a running take.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
