/**
 * The names a recorded conversation's audio is saved under: the app's
 * voice_call_<time or call id>, and the server's voice-call-<call id>.wav
 * (uploads add a _<12 digits> suffix to either).
 */
const CALL_RECORDING_NAME = /^voice[_-]call[_-]/i;

/**
 * A story saved from a voice call: its audio is the call recording, and its
 * body is the transcript. Story cards show it as an audio card, like a
 * recording, rather than as transcript text.
 */
export function isCallRecordingAttachment(attachment: { name?: string | null } | null | undefined) {
  return CALL_RECORDING_NAME.test(attachment?.name ?? '');
}

/** As above, also trusting how the story says it was captured, whatever the file is called. */
export function isCallRecordingStory(
  memory: { capture_source?: string | null },
  audio: { name?: string | null } | null | undefined,
) {
  return Boolean(audio) && (memory.capture_source === 'voice_call' || isCallRecordingAttachment(audio));
}
