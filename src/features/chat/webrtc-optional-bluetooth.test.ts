import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';

const plugin = require('../../../plugins/with-optional-bluetooth.js');

test('Bluetooth is declared optional, so Play keeps devices without it', () => {
  // The WebRTC plugin's BLUETOOTH permission otherwise makes Bluetooth hardware required.
  const manifest = plugin.declareOptionalFeatures({ manifest: { $: {} } });
  expect(manifest.manifest['uses-feature']).toEqual([
    { $: { 'android:name': 'android.hardware.bluetooth', 'android:required': 'false' } },
  ]);

  // An existing declaration is switched to optional, not duplicated.
  const existing = plugin.declareOptionalFeatures({
    manifest: { 'uses-feature': [{ $: { 'android:name': 'android.hardware.bluetooth', 'android:required': 'true' } }] },
  });
  expect(existing.manifest['uses-feature']).toHaveLength(1);
  expect(existing.manifest['uses-feature'][0].$['android:required']).toBe('false');

  const app = JSON.parse(readFileSync('app.json', 'utf8'));
  expect(app.expo.plugins).toContain('./plugins/with-optional-bluetooth');
});
