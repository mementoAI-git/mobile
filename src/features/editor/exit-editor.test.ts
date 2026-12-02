import { expect, test } from 'bun:test';
import { snapshotEditorBody } from './exit-editor';
test('flushes the last editor change and falls back if the WebView stalls', async () => {
  expect(await snapshotEditorBody(async () => '<p>Newest character</p>', () => 'old')).toBe('<p>Newest character</p>');
  expect(await snapshotEditorBody(() => new Promise(() => {}), () => 'last autosaved words', 5)).toBe('last autosaved words');
});
