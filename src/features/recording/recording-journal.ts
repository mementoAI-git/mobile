import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import { joinSegments, segmentDuration, toUri } from './recording-files';
import { RECORDINGS_FOLDER, segmentSubdirectory } from './recording-paths';

export { RECORDINGS_FOLDER, segmentSubdirectory };

/**
 * Crash-safe story recording. A take is written as a series of finished AAC segments in
 * its own folder (Documents/recordings/<id>), and this journal entry is saved *before*
 * recording starts. If the app is killed, crashes or reloads mid-take, the next launch
 * finds the entry, joins the readable segments and offers the recording back; at most
 * the segment being written (about a minute) is lost.
 */
export interface RecordingJournal {
  id: string;
  /** When the take started (ms since epoch), for "your recording from 10:42". */
  startedAt: number;
}

/** Readable segments shorter than this are dropped (an empty file from a stop at rotation). */
const MIN_SEGMENT_SECONDS = 0.2;

export const journalKey = (owner: string) => `recording-journal:${owner}`;

export function newRecordingId(now = Date.now()): string {
  return `take-${now}-${Math.random().toString(36).slice(2, 8)}`;
}

function segmentFolder(id: string) {
  return new Directory(Paths.document, RECORDINGS_FOLDER, id);
}

export async function writeJournal(owner: string, journal: RecordingJournal): Promise<void> {
  await AsyncStorage.setItem(journalKey(owner), JSON.stringify(journal));
}

export async function readJournal(owner: string): Promise<RecordingJournal | null> {
  try {
    const raw = await AsyncStorage.getItem(journalKey(owner));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<RecordingJournal>;
    return typeof parsed.id === 'string' && typeof parsed.startedAt === 'number'
      ? { id: parsed.id, startedAt: parsed.startedAt }
      : null;
  } catch {
    return null;
  }
}

export async function clearJournal(owner: string): Promise<void> {
  await AsyncStorage.removeItem(journalKey(owner));
}

/**
 * Segment files in recording order. RNAudioAPI names them `<prefix>_<yyyyMMdd_HHmmss>.<ext>`
 * (UTC), so the name sorts by time; numbers compare numerically for safety.
 */
export function orderSegmentNames(names: string[]): string[] {
  return names
    .filter((name) => /\.(m4a|mp4|aac|wav|caf)$/i.test(name))
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
}

/** Every segment file of a take, in order (as URIs). */
export function listSegments(id: string): string[] {
  const folder = segmentFolder(id);
  if (!folder.exists) return [];
  const files = folder.list().filter((entry): entry is File => entry instanceof File);
  const byName = new Map(files.map((file) => [file.name, file.uri]));
  return orderSegmentNames([...byName.keys()]).map((name) => byName.get(name)!);
}

export function deleteSegments(id: string): void {
  try {
    const folder = segmentFolder(id);
    if (folder.exists) folder.delete();
  } catch { /* Already gone. */ }
}

/**
 * Joins a take's readable segments into one m4a in Documents and deletes the segments.
 * `segments` defaults to what's on disk (recovery after a crash). Returns the file's URI,
 * or null when nothing readable was recorded.
 */
export interface SegmentIo {
  duration: (uri: string) => Promise<number>;
  join: (inputs: string[], output: string) => Promise<void>;
}
const nativeIo: SegmentIo = { duration: segmentDuration, join: joinSegments };

/**
 * Where a take's finished recording is saved: one fixed name per take, so the journal
 * alone finds it again if the app dies between joining the file and remembering it.
 */
export function finishedTakeFile(id: string): File {
  return new File(Paths.document, RECORDINGS_FOLDER, `${id}.m4a`);
}

export async function finishTake(
  id: string,
  segments: string[] = listSegments(id),
  io: SegmentIo = nativeIo,
): Promise<string | null> {
  const readable: string[] = [];
  for (const segment of segments) {
    const uri = toUri(segment);
    if (!new File(uri).exists) continue;
    if ((await io.duration(uri)) >= MIN_SEGMENT_SECONDS) readable.push(uri);
  }
  const output = finishedTakeFile(id);
  if (!readable.length) {
    deleteSegments(id);
    // Already finished before the app closed: the segments are gone, the file is kept.
    return output.exists ? output.uri : null;
  }
  // A join cut off part-way: start it again from the segments.
  if (output.exists) output.delete();
  if (readable.length === 1) {
    await new File(readable[0]).move(output);
  } else {
    await io.join(readable, output.uri);
  }
  if (!output.exists) throw new Error('Couldn’t finish the recording. It’s kept on this phone, so you can try again.');
  deleteSegments(id);
  return output.uri;
}
