/** Send bytes directly: iOS URI-based multipart uploads override audio/mp4 with audio/x-m4a. */
export function buildRecordingUpload(
  audio: Uint8Array,
  boundary: string,
  {
    filename = 'story-recording.m4a',
    type = 'audio/mp4',
    fields = {},
  }: { filename?: string; type?: string; fields?: Record<string, string> } = {},
) {
  const encoder = new TextEncoder();
  const extra = Object.entries(fields)
    .map(([name, value]) => `--${boundary}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n${value}\r\n`)
    .join('');
  const prefix = encoder.encode(`${extra}--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${filename}"\r\nContent-Type: ${type}\r\n\r\n`);
  const suffix = encoder.encode(`\r\n--${boundary}--\r\n`);
  const body = new Uint8Array(prefix.length + audio.length + suffix.length);
  body.set(prefix); body.set(audio, prefix.length); body.set(suffix, prefix.length + audio.length);
  return body.buffer;
}
