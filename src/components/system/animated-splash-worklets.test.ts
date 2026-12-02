import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';

test('the splash animation never reads a React ref on the UI thread', () => {
  const source = readFileSync('src/components/system/AnimatedSplash.tsx', 'utf8');
  // withTiming completion callbacks are worklets: refs captured there are frozen.
  for (const match of source.matchAll(/withTiming\([\s\S]*?\(complete\) => \{([\s\S]*?)\n\s{8}\}/g)) {
    expect(match[1]).not.toContain('Ref.current');
  }
  expect(source).toContain('runOnJS(onPlayed)()');
});
