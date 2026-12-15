import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// patches/@10play%2Ftentap-editor@1.0.1.patch makes the story body's dynamic-height observer
// wait for .ProseMirror instead of throwing on null. Without it, iOS 27 runs the page before
// the element exists, React unmounts the editor and the story body can't be typed in.
const TENTAP = join(import.meta.dir, '../../../node_modules/@10play/tentap-editor');
const UNPATCHED_CONNECT = 'connect(e,n){this.connected=!0,';

test('the editor page still has the connect call the patch rewrites', () => {
  // A tentap upgrade that changes this text makes the patch a silent no-op: check the fix again.
  const { editorHtml } = require(join(TENTAP, 'lib/commonjs/simpleWebEditor/build/editorHtml.js'));
  expect(editorHtml.split(UNPATCHED_CONNECT)).toHaveLength(2);
});

for (const file of ['src/RichText/RichText.tsx', 'lib/module/RichText/RichText.js', 'lib/commonjs/RichText/RichText.js']) {
  test(`${file} loads the patched editor page`, () => {
    const source = readFileSync(join(TENTAP, file), 'utf8');
    expect(source).toContain(`'${UNPATCHED_CONNECT}'`);
    expect(source).toContain("document.querySelector('.ProseMirror')");
    expect(source).toContain('editor.customSource || patchedEditorHtml');
  });
}
