const path = require('path');
const { withNativeWind } = require('nativewind/metro');
const {
  getSentryExpoConfig
} = require("@sentry/react-native/metro");

const config = getSentryExpoConfig(__dirname);

// expo-router's Android native tabs import the 944 KB Material Symbols font through
// expo-symbols. The app uses neither (guarded by src/features/startup/bundle-size.test.ts),
// so that import gets a stub and the font stays out of the bundle.
const STUBBED_MODULES = {
  '@expo-google-fonts/material-symbols/400Regular': path.resolve(__dirname, 'src/stubs/material-symbols-font.js'),
};
const resolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  const stub = STUBBED_MODULES[moduleName];
  if (stub) return { type: 'sourceFile', filePath: stub };
  return (resolveRequest ?? context.resolveRequest)(context, moduleName, platform);
};

module.exports = withNativeWind(config, { input: './global.css' });
