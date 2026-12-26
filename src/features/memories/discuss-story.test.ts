import { expect, test } from 'bun:test';
import { discussStoryText } from './discuss-story';

test('sends the title, then the words with their paragraphs', () => {
  expect(discussStoryText({ title: ' Sunday dinner ', body: '<p>At home with <b>everyone</b>.</p><p>Mum&#39;s stew.<br>Twice.</p>' }))
    .toBe("Sunday dinner\n\nAt home with everyone.\nMum's stew.\nTwice.");
  expect(discussStoryText({ title: 'Only a title', body: '' })).toBe('Only a title');
  expect(discussStoryText({ title: '', body: '<p></p>' })).toBe('');
});
