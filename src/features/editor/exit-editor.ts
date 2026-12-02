/** A stalled WebView must not trap Cancel; autosave remains the fallback. */
export async function snapshotEditorBody(read: (() => Promise<string>) | undefined, fallback: () => string, timeoutMs = 200) {
  if (!read) return fallback();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([read().catch(() => fallback()), new Promise<string>(resolve => { timer = setTimeout(() => resolve(fallback()), timeoutMs); })]);
  } finally { if (timer) clearTimeout(timer); }
}
