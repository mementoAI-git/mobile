// @ts-nocheck
import { beforeEach, describe, expect, mock, test } from 'bun:test';
import { readFileSync } from 'node:fs';

// In-memory Documents folder and AsyncStorage.
const files = new Map<string, number>(); // uri -> seconds of audio (0 = unreadable)
const storage = new Map<string, string>();
const joined: { inputs: string[]; output: string }[] = [];
const DOC = 'file:///doc';

class FakeFile {
  uri: string;
  constructor(...parts: any[]) {
    this.uri = parts.map((p) => (typeof p === 'string' ? p : p.uri)).join('/');
  }
  get name() { return this.uri.split('/').pop(); }
  get exists() { return files.has(this.uri); }
  async move(to: FakeFile) { files.set(to.uri, files.get(this.uri)!); files.delete(this.uri); }
  delete() { files.delete(this.uri); }
}
class FakeDirectory {
  uri: string;
  constructor(...parts: any[]) { this.uri = parts.map((p) => (typeof p === 'string' ? p : p.uri)).join('/'); }
  get exists() { return [...files.keys()].some((uri) => uri.startsWith(`${this.uri}/`)); }
  list() {
    return [...files.keys()].filter((uri) => uri.startsWith(`${this.uri}/`)).map((uri) => new FakeFile(uri));
  }
  delete() { for (const uri of [...files.keys()]) if (uri.startsWith(`${this.uri}/`)) files.delete(uri); }
}

mock.module('expo-file-system', () => ({ File: FakeFile, Directory: FakeDirectory, Paths: { document: { uri: DOC } } }));
mock.module('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: async (key: string) => storage.get(key) ?? null,
    setItem: async (key: string, value: string) => { storage.set(key, value); },
    removeItem: async (key: string) => { storage.delete(key); },
  },
}));
// Native duration and join, faked over the in-memory folder.
const io = {
  duration: async (uri: string) => files.get(uri) ?? 0,
  join: async (inputs: string[], output: string) => {
    joined.push({ inputs, output });
    files.set(output, inputs.reduce((sum, uri) => sum + (files.get(uri) ?? 0), 0));
  },
};

const journal = await import('./recording-journal');
const folder = (id: string) => `${DOC}/recordings/${id}`;

beforeEach(() => { files.clear(); storage.clear(); joined.length = 0; });

describe('crash-safe recording journal', () => {
  test('orders segments by their UTC timestamp names and ignores other files', () => {
    expect(journal.orderSegmentNames([
      'part_20261128_104512.m4a', 'notes.txt', 'part_20261128_104412.m4a', 'part_20261128_110001.m4a',
    ])).toEqual(['part_20261128_104412.m4a', 'part_20261128_104512.m4a', 'part_20261128_110001.m4a']);
  });

  test('the journal round-trips and is cleared', async () => {
    await journal.writeJournal('me', { id: 'take-1', startedAt: 42 });
    expect(await journal.readJournal('me')).toEqual({ id: 'take-1', startedAt: 42 });
    await journal.clearJournal('me');
    expect(await journal.readJournal('me')).toBeNull();
  });

  test('a corrupt journal entry reads as none instead of throwing', async () => {
    storage.set(journal.journalKey('me'), '{not json');
    expect(await journal.readJournal('me')).toBeNull();
  });

  test('after a crash, joins the finished segments in order and drops the one cut off mid-write', async () => {
    files.set(`${folder('t')}/part_20261128_104412.m4a`, 60);
    files.set(`${folder('t')}/part_20261128_104512.m4a`, 60);
    files.set(`${folder('t')}/part_20261128_104612.m4a`, 0); // Killed while writing: unreadable.
    const uri = await journal.finishTake('t', undefined, io);
    expect(joined).toHaveLength(1);
    expect(joined[0].inputs).toEqual([`${folder('t')}/part_20261128_104412.m4a`, `${folder('t')}/part_20261128_104512.m4a`]);
    expect(uri).toBe(joined[0].output);
    expect(files.get(uri!)).toBe(120);
    // The segment folder is gone; only the finished take is left.
    expect([...files.keys()]).toEqual([uri]);
  });

  test('a single readable segment is moved, not re-joined', async () => {
    files.set(`${folder('t')}/part_20261128_104412.m4a`, 12);
    const uri = await journal.finishTake('t', undefined, io);
    expect(joined).toHaveLength(0);
    expect(files.get(uri!)).toBe(12);
  });

  test('a take finished just before the app closed is found again from the journal alone', async () => {
    files.set(`${folder('t')}/part_20261128_104412.m4a`, 30);
    files.set(`${folder('t')}/part_20261128_104512.m4a`, 30);
    const uri = await journal.finishTake('t', undefined, io);
    expect(uri).toBe(`${DOC}/recordings/t.m4a`);
    // The app dies before the file is remembered; the next launch runs the journal again.
    expect(await journal.finishTake('t', undefined, io)).toBe(uri);
    expect(files.get(uri!)).toBe(60);
  });

  test('nothing readable: no file, and the empty folder is removed', async () => {
    files.set(`${folder('t')}/part_20261128_104412.m4a`, 0);
    expect(await journal.finishTake('t', undefined, io)).toBeNull();
    expect(files.size).toBe(0);
  });
});

describe('the story recorder keeps every take', () => {
  const hook = readFileSync('src/hooks/use-story-recording.ts', 'utf8');
  test('writes the journal before the microphone starts', () => {
    expect(hook.indexOf('await writeJournal(owner')).toBeGreaterThan(0);
    expect(hook.indexOf('await writeJournal(owner')).toBeLessThan(hook.indexOf('await candidate.start()'));
  });
  test('stores the finished file before it clears the journal', () => {
    const stop = hook.slice(hook.indexOf('const stop = useCallback'));
    expect(stop.indexOf('await AsyncStorage.setItem(storageKey, uri)')).toBeLessThan(stop.indexOf('await clearJournal(owner)'));
  });
  test('recovers a cut-off take at launch and keeps a take when the recorder closes mid-recording', () => {
    expect(hook).toContain('const journal = await readJournal(owner);');
    expect(hook).toContain('const finished = await finishTake(id, [...prior, ...paths]);');
  });
  test('calls, Siri and alarms pause the take and resume it; recorder errors save what was recorded', () => {
    expect(hook).not.toContain('&& shouldResume');
    expect(hook).toContain('} else if (pausedBySystem.current) {');
    expect(hook).toContain('void stopRef.current();');
  });
  test('a watchdog restarts a microphone that stopped, into the same take', () => {
    expect(hook).toContain('now - w.lastProgressAt > STALL_MS');
    expect(hook).toContain('priorPaths.current.push(...await old.stop())');
    expect(hook).toContain('[...priorPaths.current, ...paths]');
  });
  test('a finished file is kept even when storage refuses to note it', () => {
    const stop = hook.slice(hook.indexOf('const stop = useCallback'));
    expect(stop.indexOf('session.retain(uri)')).toBeLessThan(stop.indexOf('await AsyncStorage.setItem(storageKey, uri)'));
  });
  test('checks free space before and during a take', () => {
    expect(hook).toContain('freeBytes() < MIN_FREE_BYTES_TO_START');
    expect(hook).toContain('freeBytes() < MIN_FREE_BYTES_WHILE_RECORDING');
  });
  test('never copies or moves a file without waiting for it', () => {
    for (const file of ['src/features/recording/recording-journal.ts', 'src/hooks/use-story-recording.ts', 'app/editor.tsx']) {
      const source = readFileSync(file, 'utf8');
      for (const line of source.split('\n').filter((l) => /\.(copy|move)\(/.test(l))) expect(line).toContain('await ');
    }
  });
});
