import { beforeEach, describe, expect, mock, test } from 'bun:test';

mock.module('@react-native-async-storage/async-storage', () => ({
  default: { getItem: async () => null, setItem: async () => {}, removeItem: async () => {} },
}));
const { useAiConsentStore } = await import('@/store/ai-consent.store');
const { useDigitalMindStore } = await import('@/store/digital-mind.store');
const { syncCompanionFromAccount } = await import('./account-companion-sync');

describe('your Memento and AI consent follow the account', () => {
  beforeEach(() => {
    useDigitalMindStore.setState({ profiles: {} });
    useAiConsentStore.setState({ accepted: {} });
  });

  test('takes the saved name, look and consent from the profile', () => {
    syncCompanionFromAccount({
      _id: 'u1',
      digital_mind: { name: 'Sage', style: 'diamond', colour: 'blue' },
      ai_consent: { version: 1, accepted_at: '2026-12-18T00:00:00.000Z' },
    });
    expect(useDigitalMindStore.getState().profiles.u1).toEqual({ name: 'Sage', style: 'diamond', colour: 'blue' });
    expect(useAiConsentStore.getState().accepted.u1?.version).toBe(1);
  });

  test('leaves this device alone when the account has nothing saved', () => {
    useDigitalMindStore.getState().save('u1', { name: 'Local', style: 'star', colour: 'green' });
    syncCompanionFromAccount({ _id: 'u1', digital_mind: null, ai_consent: { version: 0, accepted_at: '' } });
    expect(useDigitalMindStore.getState().profiles.u1?.name).toBe('Local');
    expect(useAiConsentStore.getState().accepted.u1).toBeUndefined();
  });
});
