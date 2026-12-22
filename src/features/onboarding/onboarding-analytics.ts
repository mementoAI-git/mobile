import { useEffect } from 'react';

import { analytics } from '@/lib/analytics';

/**
 * Onboarding funnel events. The web app sends the same names and step
 * numbers, so one PostHog funnel covers both platforms. Only the step is
 * sent: never answers, names or anything typed.
 */
export const ONBOARDING_STEPS = [
  'welcome',
  'nickname',
  'reasons',
  'about',
  'life_areas',
  'summary',
  // Web only: its People step comes after the summary. Kept so both lists stay identical.
  'people',
] as const;
export type OnboardingStepName = (typeof ONBOARDING_STEPS)[number];

type Capture = (event: string, properties?: Record<string, string | number>) => void;

/** One tracker per client; exported for tests. */
export function createOnboardingTracker(capture: Capture | null) {
  let currentStep: OnboardingStepName | null = null;
  const stepNumber = (step: OnboardingStepName) => ONBOARDING_STEPS.indexOf(step) + 1;
  return {
    step(step: OnboardingStepName) {
      // Re-renders and remounts repeat the same step.
      if (step === currentStep) return;
      currentStep = step;
      capture?.('onboarding_step_viewed', { step, step_number: stepNumber(step) });
    },
    skipped() {
      capture?.(
        'onboarding_skipped',
        currentStep ? { from_step: currentStep, step_number: stepNumber(currentStep) } : {},
      );
      currentStep = null;
    },
    completed(details: { lifeAreaCount: number; joinReasonCount: number; motivationType?: string }) {
      capture?.('onboarding_completed', {
        life_area_count: details.lifeAreaCount,
        join_reason_count: details.joinReasonCount,
        ...(details.motivationType ? { motivation_type: details.motivationType } : {}),
      });
      currentStep = null;
    },
  };
}

const client = analytics;
export const onboardingTracker = createOnboardingTracker(
  client ? (event, properties) => client.capture(event, properties) : null,
);

/** The preferences screen holds three steps. */
export function preferencesStep(step: 2 | 3 | 4): OnboardingStepName {
  return step === 2 ? 'reasons' : step === 3 ? 'about' : 'life_areas';
}

/** Record the onboarding screen being shown. */
export function useTrackOnboardingStep(step: OnboardingStepName) {
  useEffect(() => {
    onboardingTracker.step(step);
  }, [step]);
}
