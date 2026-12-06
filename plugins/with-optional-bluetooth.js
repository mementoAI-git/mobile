const { withAndroidManifest } = require('@expo/config-plugins');

/**
 * The WebRTC plugin adds android.permission.BLUETOOTH (for headset audio in calls). Android
 * reads that permission as "Bluetooth hardware required" unless the manifest says otherwise,
 * so Google Play hides the app from devices without Bluetooth (8 phones and tablets at
 * 1.2.1). Bluetooth is optional: calls use the speaker or a wired headset without it.
 */
const OPTIONAL_FEATURES = ['android.hardware.bluetooth'];

function declareOptionalFeatures(manifest) {
  const root = manifest.manifest;
  root['uses-feature'] = root['uses-feature'] ?? [];
  for (const name of OPTIONAL_FEATURES) {
    const existing = root['uses-feature'].find((feature) => feature.$?.['android:name'] === name);
    if (existing) existing.$['android:required'] = 'false';
    else root['uses-feature'].push({ $: { 'android:name': name, 'android:required': 'false' } });
  }
  return manifest;
}

module.exports = function withOptionalBluetooth(config) {
  return withAndroidManifest(config, (modConfig) => {
    modConfig.modResults = declareOptionalFeatures(modConfig.modResults);
    return modConfig;
  });
};

module.exports.declareOptionalFeatures = declareOptionalFeatures;
module.exports.OPTIONAL_FEATURES = OPTIONAL_FEATURES;
