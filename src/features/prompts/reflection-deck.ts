/** A swipe past this share of the card, or a flick this fast (points per second), changes reflection. */
const DISTANCE_SHARE = 0.2;
const FLICK_VELOCITY = 500;
const FLICK_MIN_DISTANCE = 16;

/**
 * Where the Topics reflection card settles after a swipe. `moved` and `velocity`
 * are along the swipe's axis: negative is up or left, toward the next reflection.
 */
export function nextDeckIndex(from: number, moved: number, velocity: number, span: number, count: number): number {
  'worklet';
  const far = Math.abs(moved) > span * DISTANCE_SHARE;
  const flick = Math.abs(moved) > FLICK_MIN_DISTANCE && Math.abs(velocity) > FLICK_VELOCITY && Math.sign(velocity) === Math.sign(moved);
  const step = far || flick ? (moved < 0 ? 1 : -1) : 0;
  return Math.max(0, Math.min(count - 1, from + step));
}
