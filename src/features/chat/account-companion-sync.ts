/**
 * Your Memento's name and look, and the AI consent, are saved on the account so
 * they follow the member to the web app and to other devices. The local stores
 * stay as the fast copy; a profile load brings them in line with the account.
 */
import type { IUser } from '@/types';
import { useAiConsentStore } from '@/store/ai-consent.store';
import { useDigitalMindStore } from '@/store/digital-mind.store';
import { AI_CONSENT_VERSION, hasAcceptedAiConsent } from './ai-consent';

export function syncCompanionFromAccount(user: Pick<IUser, '_id' | 'digital_mind' | 'ai_consent'> | null | undefined) {
  const userId = user?._id;
  if (!userId) return;
  if (user.digital_mind) useDigitalMindStore.getState().save(userId, user.digital_mind);
  const consent = user.ai_consent;
  if (consent && consent.version >= AI_CONSENT_VERSION
    && !hasAcceptedAiConsent(useAiConsentStore.getState().accepted, userId)) {
    useAiConsentStore.getState().accept(userId);
  }
}
