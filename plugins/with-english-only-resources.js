const { withAppBuildGradle } = require('@expo/config-plugins');

/**
 * Memento is English-only: its screens are all in JS. Android libraries still bundle
 * their own messages in dozens of languages, which only make the app bigger. Keeping
 * English resources alone drops them; system dialogs (permissions, pickers) are drawn by
 * Android itself and stay in the phone's language.
 */
const LOCALES = ['en'];
const MARKER = '// Memento: English-only resources';

function keepEnglishResources(contents) {
  if (contents.includes(MARKER)) return contents;
  const anchor = /\n    defaultConfig \{\n/;
  if (!anchor.test(contents)) {
    throw new Error('Unable to keep English-only resources: app/build.gradle defaultConfig was not found.');
  }
  const block = [
    `    ${MARKER} (plugins/with-english-only-resources.js)`,
    '    androidResources {',
    `        localeFilters += [${LOCALES.map((locale) => `"${locale}"`).join(', ')}]`,
    '    }',
  ].join('\n');
  return contents.replace(anchor, (match) => `\n${block}\n${match.slice(1)}`);
}

module.exports = function withEnglishOnlyResources(config) {
  return withAppBuildGradle(config, (modConfig) => {
    modConfig.modResults.contents = keepEnglishResources(modConfig.modResults.contents);
    return modConfig;
  });
};

module.exports.keepEnglishResources = keepEnglishResources;
module.exports.LOCALES = LOCALES;
