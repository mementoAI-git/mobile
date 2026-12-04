/**
 * The provider-neutral shape of one live voice session, so the call code can
 * drive Gemini Live or OpenAI GPT-Live the same way.
 */

/** Why a provider session ended. */
export type VoiceProviderCloseReason =
  /** The app (or the server, at the call limit) asked the session to close. */
  | 'close_requested'
  /** The provider's session lifetime ran out. */
  | 'expired'
  /** The provider ended the session over its content policy. */
  | 'content'
  /** The provider hung up for any other reason. */
  | 'remote_hangup'
  /** The network dropped and did not come back in time. */
  | 'connection_lost'
  /** The session could not be started. */
  | 'failed';

export type VoiceProviderEffect =
  | { type: 'connected' }
  | { type: 'user-transcript'; delta: string }
  | { type: 'assistant-transcript'; delta: string }
  | { type: 'tool-call'; id: string; name: string; args: Record<string, unknown> }
  /** GPT-Live delegated a task to its Responses backend. */
  | { type: 'task-started'; id: string; offsetMs?: number }
  | { type: 'task-tool'; id: string; name: string }
  /** The backend's answer for the task is back. */
  | { type: 'task-answered'; id: string }
  /** The provider rejected something the app or server sent. */
  | { type: 'provider-error'; code?: string; message?: string }
  | { type: 'closed'; reason: VoiceProviderCloseReason };

export interface VoiceProviderSession {
  /**
   * Starts the session. Never rejects: a session that cannot start reports
   * `{type: 'closed', reason: 'failed'}` instead.
   */
  connect(): Promise<void>;
  setMuted(muted: boolean): void;
  /** Answers a device tool call, then asks the model to carry on. */
  sendToolOutput(callId: string, output: string): void;
  /** Ends the session; reports `closed('close_requested')` once. */
  close(): void;
  /** Subscribes to the session's effects; returns the unsubscribe. */
  onEffect(listener: (effect: VoiceProviderEffect) => void): () => void;
}
