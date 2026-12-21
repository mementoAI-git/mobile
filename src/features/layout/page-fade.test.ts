import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { dockFade } from './page-fade';

test('the dock fade is softer on Light Sky only', () => {
  expect(dockFade({ dark: false, background: 'transparent' })).toEqual({ opacity: 0.5, blurIntensity: 50 });
  expect(dockFade({ dark: true, background: 'transparent' })).toEqual({ opacity: 1, blurIntensity: 90 });
  expect(dockFade({ dark: false, background: '#ffffff' })).toEqual({ opacity: 1, blurIntensity: 0 });
  expect(dockFade({ dark: true, background: '#12131a', blur: true })).toEqual({ opacity: 1, blurIntensity: 90 });
});

// A native mask keeps drawing children added or removed after it mounts: a grey band, or a crash.
test('the blur under each fade stays mounted when the theme or voice mode changes', () => {
  for (const file of ['src/components/ui/FrostedHeaderBackdrop.tsx', 'src/components/TabBar.tsx', 'src/screens/ChatScreen.tsx']) {
    const mask = readFileSync(file, 'utf8').split('<MaskedView')[1].split('</MaskedView>')[0];
    expect(mask).toMatch(/\{Platform\.OS === 'ios' && (\(\s*)?<BlurView/);
    expect(mask.match(/&&\s*\(?\s*</g)).toHaveLength(1);
  }
});
