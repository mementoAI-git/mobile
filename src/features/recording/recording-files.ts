import { Platform } from 'react-native';

type RecordingFilesNative = {
  audioDuration(path: string): Promise<number>;
  joinAudio(inputs: string[], output: string): Promise<number>;
  /** Missing in builds from before it was added. */
  protectFolder?(path: string): boolean;
};

/** iOS joins with AVFoundation (modules/memento-recording-files): the app's RNAudioAPI has no FFmpeg there. */
function iosNative(): RecordingFilesNative | null {
  if (Platform.OS !== 'ios') return null;
  const { requireOptionalNativeModule } = require('expo') as typeof import('expo');
  return requireOptionalNativeModule<RecordingFilesNative>('MementoRecordingFiles');
}

/** A plain filesystem path (what the native recorder reports) for a file URI or path. */
export function toPath(uriOrPath: string): string {
  return uriOrPath.startsWith('file://') ? decodeURI(uriOrPath.slice('file://'.length)) : uriOrPath;
}

/** A file URI (what expo-file-system and uploads take) for a path or URI. */
export function toUri(uriOrPath: string): string {
  return uriOrPath.startsWith('file://') ? uriOrPath : `file://${encodeURI(uriOrPath)}`;
}

/**
 * Whether finished segments can be joined into one file. Without it the recorder writes a
 * single file (a build from before the join module: crash protection waits for a rebuild).
 */
export function canJoinSegments(): boolean {
  if (Platform.OS === 'ios') return iosNative() !== null;
  return Platform.OS === 'android';
}

/** Seconds of audio in a segment; 0 when it can't be read (cut off mid-write). */
export async function segmentDuration(uriOrPath: string): Promise<number> {
  try {
    const native = iosNative();
    if (native) return await native.audioDuration(toPath(uriOrPath));
    const { getAudioDuration } = require('react-native-audio-api') as typeof import('react-native-audio-api');
    const seconds = await getAudioDuration(toPath(uriOrPath));
    return Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
  } catch {
    return 0;
  }
}

/** Joins segments, in order, into `output` without re-encoding. Throws when none can be read. */
export async function joinSegments(inputs: string[], output: string): Promise<void> {
  const native = iosNative();
  if (native) {
    await native.joinAudio(inputs.map(toPath), toPath(output));
    return;
  }
  const { concatAudioFiles } = require('react-native-audio-api') as typeof import('react-native-audio-api');
  await concatAudioFiles(inputs.map(toPath), toPath(output));
}

/**
 * Creates `Documents/<subdirectory>` and keeps it writable while the phone is locked
 * (iOS). A take recorded in a pocket writes its segments with the screen locked; under
 * full data protection those writes would fail and the take would stop.
 */
export function protectRecordingFolder(subdirectory: string): void {
  try {
    const { Directory, Paths } = require('expo-file-system') as typeof import('expo-file-system');
    const folder = new Directory(Paths.document, subdirectory);
    if (!folder.exists) folder.create({ intermediates: true, idempotent: true });
    iosNative()?.protectFolder?.(toPath(folder.uri));
  } catch {
    // Best effort: recording still works while the phone is unlocked.
  }
}
