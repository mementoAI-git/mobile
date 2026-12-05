import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';

test('Android release builds keep WebRTC classes through R8', () => {
  // WebRTC's native code finds its Java classes by name, and R8 stops on the optional
  // Dav1d decoder class that isn't shipped; without these rules the release build fails.
  const app = JSON.parse(readFileSync('app.json', 'utf8'));
  const props = app.expo.plugins.find((entry: unknown) => Array.isArray(entry) && entry[0] === 'expo-build-properties');
  expect(props[1].android.enableMinifyInReleaseBuilds).toBe(true);
  const rules: string = props[1].android.extraProguardRules;
  expect(rules).toContain('-keep class org.webrtc.** { *; }');
  expect(rules).toContain('-keep class com.oney.WebRTCModule.** { *; }');
  expect(rules).toContain('-dontwarn org.webrtc.**');
});
