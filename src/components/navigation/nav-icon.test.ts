import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';

const read = (path: string) => readFileSync(path, 'utf8');

test('navigation icons are neutral ink, never the brand orange', () => {
  const icon = read('src/components/navigation/NavIcon.tsx');
  expect(icon).toContain('colors.textStrong');
  expect(icon).toContain('colors.textBase');
  for (const file of ['src/components/navigation/NavIcon.tsx', 'src/components/TabBar.tsx']) {
    expect(read(file), file).not.toMatch(/colors\.brand|COLORS\.brand/);
  }
});

test('the dock and the app menu share them, and they move only when pressed', () => {
  const icon = read('src/components/navigation/NavIcon.tsx');
  expect(icon).toContain('if (!plays) return;');
  expect(icon).toContain('ReduceMotion.System');
  expect(read('src/components/TabBar.tsx')).toContain('plays={plays}');
  expect(read('src/components/navigation/AppMenuLayout.tsx')).toContain('<NavIcon');
});
