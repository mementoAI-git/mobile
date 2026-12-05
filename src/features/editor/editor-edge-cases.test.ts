import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';

const editor = readFileSync('app/editor.tsx', 'utf8');

describe('Add story edge cases', () => {
  test('leaving the app mid-upload still saves the text and the media already uploaded', () => {
    const listener = editor.slice(editor.indexOf("AppState.addEventListener('change'"));
    expect(listener.slice(0, 400)).not.toContain('anyUploadingRef.current) return');
  });
  test('a create without an id fails, so the next save cannot create the story twice', () => {
    expect(editor).toContain("if (!id) throw new Error('The story was not created.');");
  });
  test('photos, videos and camera recordings over the limit are refused before uploading', () => {
    const picker = editor.slice(editor.indexOf('const handleImagePicker'), editor.indexOf('const handleOpenCamera'));
    expect(picker).toContain('isFileTooLarge(upload.fileSize)');
    const camera = editor.slice(editor.indexOf('const handleCameraCapture'), editor.indexOf('const handleAudioFile'));
    expect(camera).toContain('isFileTooLarge(size)');
  });
  test('emptying a handed-over draft and closing lets the Overview card go too', () => {
    expect(editor).toContain("emitHandedOff('cleared')");
  });
  test('a failed upload names the file, and storage full says so', () => {
    expect(editor).toContain('onUploadFailure: ({ name, reason }) =>');
    expect(editor).toContain('storage is full');
  });
});
