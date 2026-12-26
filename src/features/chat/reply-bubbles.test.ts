import { expect, test } from 'bun:test';
import { createTextReveal, BUBBLE_PAUSE_MS } from './text-reveal';
import { endsAtReplyBreak, joinReplyBubbles, replyBubbleBreaks, splitReplyBubbles } from './reply-bubbles';
import { chatOpenerFromParams } from './chat-opener';

test('a reply splits into bubbles at lines of only dashes, as on web', () => {
  expect(splitReplyBubbles('You kept coming back to Lagos.\n\n---\n\nWant to start there?')).toEqual([
    'You kept coming back to Lagos.',
    'Want to start there?',
  ]);
  expect(splitReplyBubbles('A well-known place.\n- first\n- second')).toEqual(['A well-known place.\n- first\n- second']);
  // A break still arriving is hidden rather than shown as dashes.
  expect(splitReplyBubbles('First bubble.\n--')).toEqual(['First bubble.']);
  expect(joinReplyBubbles('One\n---\nTwo')).toBe('One\n\nTwo');
  expect(replyBubbleBreaks('One\n---\nTwo')).toEqual([{ start: 3, end: 8 }]);
  expect(endsAtReplyBreak('One\n---\n')).toBe(true);
  expect(endsAtReplyBreak('One\n---\nT')).toBe(false);
});

test('typing finishes a bubble, then pauses before the next', async () => {
  let clock = 0;
  const frames: string[] = [];
  const ticks: (() => void)[] = [];
  const reveal = createTextReveal({
    onText: (text) => frames.push(text),
    schedule: (tick) => { ticks.push(tick); return () => undefined; },
    now: () => clock,
  });
  reveal.update('Hi\n---\nYo');
  const step = () => ticks.shift()?.();
  step();
  expect(frames.at(-1)).toBe('Hi');
  step();
  expect(frames.at(-1)).toBe('Hi\n---\n');
  step();
  expect(frames.at(-1)).toBe('Hi\n---\n');
  clock += BUBBLE_PAUSE_MS;
  step();
  expect(frames.at(-1)).toBe('Hi\n---\nYo');
});

test('Reflect on this and Discuss in Chat pass an opener, not a message', () => {
  expect(chatOpenerFromParams({ openerField: 'work_purpose' })).toEqual({ kind: 'field', field: 'work_purpose' });
  expect(chatOpenerFromParams({ openerStory: 'abc' })).toEqual({ kind: 'story', story: 'abc' });
  expect(chatOpenerFromParams({})).toBeNull();
});
