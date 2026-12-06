// Stands in for @expo-google-fonts/material-symbols/400Regular (metro.config.js).
// expo-router imports it through expo-symbols for Android native tabs, which this app
// doesn't use, so the real 944 KB font would ship unused. The font only loads when a
// Material symbol is drawn; if one ever is, it falls back to the system font.
module.exports = { MaterialSymbols_400Regular: null };
