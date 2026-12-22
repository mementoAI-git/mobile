import { describe, expect, mock, test } from 'bun:test';

import { ONBOARDING_STEPS, createOnboardingTracker, preferencesStep } from './onboarding-analytics';

function tracker() {
  const capture = mock((_event: string, _props?: Record<string, string | number>) => {});
  return { capture, t: createOnboardingTracker(capture) };
}

describe('onboarding analytics', () => {
  test('records each step once with its position in the flow', () => {
    const { capture, t } = tracker();
    t.step('welcome');
    t.step('welcome');
    t.step('reasons');
    expect(capture.mock.calls).toEqual([
      ['onboarding_step_viewed', { step: 'welcome', step_number: 1 }],
      ['onboarding_step_viewed', { step: 'reasons', step_number: 3 }],
    ]);
  });

  test('records where a skip happened, then starts fresh', () => {
    const { capture, t } = tracker();
    t.step('about');
    t.skipped();
    expect(capture).toHaveBeenLastCalledWith('onboarding_skipped', { from_step: 'about', step_number: 4 });
    t.step('about');
    expect(capture).toHaveBeenLastCalledWith('onboarding_step_viewed', { step: 'about', step_number: 4 });
  });

  test('records completion with counts only, matching the web event', () => {
    const { capture, t } = tracker();
    t.step('summary');
    t.completed({ lifeAreaCount: 2, joinReasonCount: 1, motivationType: 'explorer' });
    expect(capture).toHaveBeenLastCalledWith('onboarding_completed', {
      life_area_count: 2,
      join_reason_count: 1,
      motivation_type: 'explorer',
    });
  });

  test('does nothing when analytics is off', () => {
    const t = createOnboardingTracker(null);
    expect(() => {
      t.step('welcome');
      t.skipped();
      t.completed({ lifeAreaCount: 0, joinReasonCount: 0 });
    }).not.toThrow();
  });

  test('uses the same steps and numbers as the web app', () => {
    expect(ONBOARDING_STEPS).toEqual(['welcome', 'nickname', 'reasons', 'about', 'life_areas', 'summary', 'people']);
  });

  test('maps the three preference screens', () => {
    expect(([2, 3, 4] as const).map(preferencesStep)).toEqual(['reasons', 'about', 'life_areas']);
  });
});
