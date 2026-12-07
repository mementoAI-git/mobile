import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';

const plugin = require('../../../plugins/with-english-only-resources.js');

const APP_GRADLE = [
  'android {',
  '    namespace "io.mymemento.app"',
  '    defaultConfig {',
  "        applicationId 'io.mymemento.app'",
  '    }',
  '}',
].join('\n');

test('Android keeps English resources only, since the app is English-only', () => {
  const out = plugin.keepEnglishResources(APP_GRADLE);
  expect(out).toContain('androidResources {\n        localeFilters += ["en"]\n    }\n    defaultConfig {');
  // Running prebuild again doesn't add a second block.
  expect(plugin.keepEnglishResources(out)).toBe(out);
  expect(() => plugin.keepEnglishResources('android {\n}')).toThrow(/defaultConfig/);

  const app = JSON.parse(readFileSync('app.json', 'utf8'));
  expect(app.expo.plugins).toContain('./plugins/with-english-only-resources');
});

test('the unused post-quantum Picnic data files stay out of the Android app', () => {
  // expo-updates brings BouncyCastle; updates aren't code-signed, so R8 keeps no Picnic
  // code, but its 1.2 MB of data files would still ship.
  const app = JSON.parse(readFileSync('app.json', 'utf8'));
  const buildProperties = app.expo.plugins.find(
    (entry: unknown) => Array.isArray(entry) && entry[0] === 'expo-build-properties',
  );
  expect(buildProperties[1].android.packagingOptions.exclude).toContain('org/bouncycastle/pqc/crypto/picnic/**');
  expect(app.expo.updates.codeSigningCertificate).toBeUndefined();
});
