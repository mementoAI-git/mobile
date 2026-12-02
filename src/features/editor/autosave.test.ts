import { expect, test } from 'bun:test';
import { isMeaningfulDraftContent } from './autosave';

test('correctly identifies whether story content is meaningful', () => {
  expect(isMeaningfulDraftContent('Title', '')).toBe(true);
  expect(isMeaningfulDraftContent('', '<p>Hello world</p>')).toBe(true);
  expect(isMeaningfulDraftContent('', '<p><br></p>')).toBe(false);
  expect(isMeaningfulDraftContent('   ', '   ')).toBe(false);
});
