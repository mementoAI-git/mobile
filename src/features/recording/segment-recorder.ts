import { Platform } from 'react-native';
import { COLORS } from '@/constants/tokens';
import { canJoinSegments, protectRecordingFolder } from './recording-files';
import { segmentSubdirectory } from './recording-paths';

/**
 * Speech capture: mono AAC, 24 kHz at 48 kbps (about 21 MB an hour). Each segment
 * starts a fresh AAC encode, so a higher rate than 16 kHz keeps the encoder's start-up
 * delay at segment joins short; the join trims it anyway.
 */
export const RECORDING_SAMPLE_RATE = 24_000;
export const RECORDING_BIT_RATE = 48_000;
/**
 * A finished segment about every minute (6 KB/s × 60). A crash or a killed app loses at
 * most the segment being written; RNAudioAPI advises at least 200 KB for M4A segments.
 */
export const SEGMENT_BYTES = 360_000;
export const MICROPHONE_BUSY = 'The microphone is in use by a call or another recording.';
/** Microphone level updates for the waveform: 10 a second. */
const LEVEL_SAMPLE_RATE = 16_000;
const LEVEL_BUFFER = 1_600;

export interface SegmentRecorderEvents {
  /** 0–1 microphone level, about every 100 ms while recording. */
  onLevel: (level: number) => void;
  /** The native recorder failed mid-take (storage full, the microphone was lost). */
  onError: (message: string) => void;
  /** A phone call, Siri or an alarm took the microphone (`began`), or gave it back. */
  onInterruption: (event: { began: boolean; shouldResume: boolean }) => void;
  /** Paused (true) or resumed from the Android recording notification; the recorder already has. */
  onNotificationPause?: (paused: boolean) => void;
}

export interface SegmentRecorder {
  start(): Promise<void>;
  pause(): void;
  resume(): void;
  /** Stops and returns the take's segment files (paths), oldest first. */
  stop(): Promise<string[]>;
  /** Seconds recorded so far, pauses excluded. */
  seconds(): number;
  /**
   * Detaches listeners and lets the audio session go. Safe to call more than once.
   * `keepSession` leaves the session on, for a recorder that replaces this one mid-take.
   */
  release(options?: { keepSession?: boolean }): void;
}

/**
 * The Android recording notification. While it is up, a microphone foreground service
 * keeps the take recording with the screen off or the app in the background; without
 * it Android silences the microphone a few seconds after the screen goes off. Stop
 * stays in the app, where the take is joined and saved (the notification's own stop
 * ends the recorder natively, past that).
 */
export function recordingNotificationInfo(paused: boolean) {
  return {
    // White mic drawn by plugins/with-recording-notification-icon.js, tinted brand orange.
    smallIconResourceName: 'ic_stat_recording',
    color: argbColor(COLORS.brand),
    title: paused ? 'Recording paused' : 'Recording',
    contentText: paused ? 'Resume when you’re ready.' : 'Memento keeps recording until you stop.',
    paused,
    usesChronometer: true,
    showStopAction: false,
    dismissible: false,
  };
}

/** An opaque `#RRGGBB` as the signed ARGB int Android notifications take. */
export function argbColor(hex: string): number {
  return (0xff000000 | parseInt(hex.slice(1, 7), 16)) | 0;
}

/** 0–1 level from a buffer's RMS, on the -60…0 dB scale the waveform used before. */
export function levelFromSamples(samples: Float32Array): number {
  if (!samples.length) return 0;
  let sum = 0;
  for (let i = 0; i < samples.length; i += 1) sum += samples[i] * samples[i];
  const rms = Math.sqrt(sum / samples.length);
  if (rms <= 0) return 0;
  const decibels = 20 * Math.log10(rms);
  return Math.max(0, Math.min(1, (decibels + 60) / 60));
}

/**
 * The story recorder on RNAudioAPI: capture and AAC encoding run in its native engine
 * (nothing per-sample on the JS thread except a 10/s level), and the file is written in
 * finished segments (see recording-journal.ts). Without a way to join segments (an older
 * build) it writes one file, as before.
 */
export function createSegmentRecorder(takeId: string, events: SegmentRecorderEvents): SegmentRecorder {
  const api = require('react-native-audio-api') as typeof import('react-native-audio-api');
  const { AudioManager, AudioRecorder, BitDepth, FileDirectory, FileFormat, FlacCompressionLevel, IOSAudioQuality, RecordingNotificationManager } = api;

  const recorder = new AudioRecorder();
  protectRecordingFolder(segmentSubdirectory(takeId));
  const file = recorder.enableFileOutput({
    format: FileFormat.M4A,
    channelCount: 1,
    directory: FileDirectory.Document,
    subDirectory: segmentSubdirectory(takeId),
    fileNamePrefix: 'part',
    rotateIntervalBytes: canJoinSegments() ? SEGMENT_BYTES : 0,
    preset: {
      sampleRate: RECORDING_SAMPLE_RATE,
      bitRate: RECORDING_BIT_RATE,
      bitDepth: BitDepth.Bit16,
      iosQuality: IOSAudioQuality.High,
      flacCompressionLevel: FlacCompressionLevel.L0,
    },
  });
  if (file.status === 'error') throw new Error(file.message);

  let released = false;
  /** True once this recorder configured and activated the audio session (so it may switch it off). */
  let ownsSession = false;
  let interruptions: { remove(): void } | undefined;
  /** Android: the recording notification (and its foreground service) is up. */
  let notifying = false;
  let notificationActions: { remove(): void }[] = [];

  const showNotification = async (paused: boolean) => {
    if (Platform.OS !== 'android' || released) return;
    notifying = true;
    try { await RecordingNotificationManager.show(recordingNotificationInfo(paused)); } catch { /* The take records on; only screen-off capture is at risk. */ }
  };

  const release = (options?: { keepSession?: boolean }) => {
    if (released) return;
    released = true;
    try { recorder.clearOnAudioReady(); } catch { /* Already cleared. */ }
    try { recorder.clearOnError(); } catch { /* Already cleared. */ }
    interruptions?.remove();
    notificationActions.forEach((subscription) => subscription.remove());
    notificationActions = [];
    if (notifying) {
      notifying = false;
      void RecordingNotificationManager.hide().catch(() => {});
    }
    // Never touch a session this recorder didn't set up: it may be a voice call's.
    if (!ownsSession || options?.keepSession) return;
    try { AudioManager.observeAudioInterruptions(false); } catch { /* Not observing. */ }
    void AudioManager.setAudioSessionActivity(false).catch(() => {});
  };

  return {
    async start() {
      // A voice call (or another take) holds the microphone: refuse before changing the
      // audio session, which would cut the call's audio.
      if (AudioRecorder.isRecordingOngoing()) throw new Error(MICROPHONE_BUSY);
      ownsSession = true;
      // Play-and-record keeps other app sounds (and the call voice engine's setup) intact;
      // Bluetooth HFP lets AirPods and headsets be the microphone.
      AudioManager.setAudioSessionOptions({
        iosCategory: 'playAndRecord',
        iosMode: 'default',
        iosOptions: ['defaultToSpeaker', 'allowBluetoothHFP'],
      });
      await AudioManager.setAudioSessionActivity(true);
      AudioManager.observeAudioInterruptions(true);
      interruptions = AudioManager.addSystemEventListener('interruption', (event) => {
        events.onInterruption({ began: event.type === 'began', shouldResume: event.shouldResume });
      });
      const ready = recorder.onAudioReady(
        { sampleRate: LEVEL_SAMPLE_RATE, bufferLength: LEVEL_BUFFER, channelCount: 1 },
        (event) => events.onLevel(levelFromSamples(event.buffer.getChannelData(0))),
      );
      if (ready.status === 'error') throw new Error(ready.message);
      recorder.onError((event) => events.onError(event.message));
      const started = await recorder.start();
      if (started.status === 'error') throw new Error(started.message);
      // Shown while the app is still on screen: Android refuses to start a microphone
      // foreground service from the background.
      if (Platform.OS === 'android') {
        await showNotification(false);
        // The notification's own Pause/Resume already pause the recorder and flip its button;
        // its title and text are ours, so they are shown again to match.
        const fromNotification = (paused: boolean) => () => {
          void showNotification(paused);
          events.onNotificationPause?.(paused);
        };
        notificationActions = [
          RecordingNotificationManager.addEventListener('recordingNotificationPause', fromNotification(true)),
          RecordingNotificationManager.addEventListener('recordingNotificationResume', fromNotification(false)),
        ];
      }
    },
    pause: () => { recorder.pause(); void showNotification(true); },
    resume: () => { recorder.resume(); void showNotification(false); },
    async stop() {
      const result = await recorder.stop();
      if (result.status === 'error') throw new Error(result.message);
      return result.paths;
    },
    seconds: () => {
      try { return recorder.getCurrentDuration(); } catch { return 0; }
    },
    release,
  };
}

/**
 * Switches the audio session off after a take whose recorder was replaced mid-take and
 * couldn't be restarted (its predecessor kept the session on for it).
 */
export function releaseRecordingSession(): void {
  try {
    const { AudioManager } = require('react-native-audio-api') as typeof import('react-native-audio-api');
    try { AudioManager.observeAudioInterruptions(false); } catch { /* Not observing. */ }
    void AudioManager.setAudioSessionActivity(false).catch(() => {});
  } catch { /* No audio module. */ }
}

/** True when RNAudioAPI still holds a recording session (another recorder, or a call). */
export function isNativeRecordingOngoing(): boolean {
  try {
    const { AudioRecorder } = require('react-native-audio-api') as typeof import('react-native-audio-api');
    return AudioRecorder.isRecordingOngoing();
  } catch {
    return false;
  }
}
