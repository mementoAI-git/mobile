import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';

test('the Material Symbols font stays out of the bundle only while nothing draws Material symbols', () => {
  // metro.config.js stubs the font; native tabs or expo-symbols would need the real one.
  const metro = readFileSync('metro.config.js', 'utf8');
  expect(metro).toContain("'@expo-google-fonts/material-symbols/400Regular'");
  const users = execSync(
    "grep -rlE \"expo-symbols|SymbolView|NativeTabs|unstable-native-tabs\" app src --include='*.ts' --include='*.tsx' || true",
    { encoding: 'utf8' },
  ).split('\n').filter((file) => file && !file.endsWith('.test.ts'));
  expect(users).toEqual([]);
});

test('the camera ships without a barcode scanner, which the app never uses', () => {
  const app = JSON.parse(readFileSync('app.json', 'utf8'));
  const camera = app.expo.plugins.find((entry: unknown) => Array.isArray(entry) && entry[0] === 'expo-camera');
  expect(camera[1].barcodeScannerEnabled).toBe(false);
  // Android's prebuilt expo-camera always pulls in ML Kit barcode scanning (about 5 MB);
  // only a source build honours the setting above.
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
  expect(pkg.expo.autolinking.android.buildFromSource).toContain('expo-camera');
  // The camera code still names the scanner classes (guarded at runtime), so R8 must not fail on them.
  const rules = app.expo.plugins.find((entry: unknown) => Array.isArray(entry) && entry[0] === 'expo-build-properties')[1]
    .android.extraProguardRules;
  expect(rules).toContain('-dontwarn com.google.mlkit.vision.barcode.**');
  expect(rules).toContain('-dontwarn com.google.mlkit.vision.codescanner.**');
  expect(rules).toContain('-dontwarn com.google.mlkit.vision.common.InputImage');
  const scanning = execSync(
    "grep -rlE \"onBarcodeScanned|barcodeScannerSettings|scanFromURLAsync|launchScanner\" app src --include='*.tsx' --include='*.ts' || true",
    { encoding: 'utf8' },
  ).split('\n').filter((file) => file && !file.endsWith('.test.ts'));
  expect(scanning).toEqual([]);
});
