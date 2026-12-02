import { expect, test } from 'bun:test';
import { dockFade } from './page-fade';

test('the dock fade is softer on Light Sky only', () => {
  expect(dockFade({ dark: false, background: 'transparent' })).toEqual({ opacity: 0.5, blurIntensity: 50 });
  expect(dockFade({ dark: true, background: 'transparent' })).toEqual({ opacity: 1, blurIntensity: 90 });
  expect(dockFade({ dark: false, background: '#ffffff' })).toEqual({ opacity: 1, blurIntensity: 90 });
});
