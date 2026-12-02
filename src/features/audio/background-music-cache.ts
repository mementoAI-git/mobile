import type { BackgroundTrack } from './background-music';

type BackgroundMusicCache = {
  cacheDirectory: string | null;
  getInfo: (uri: string) => Promise<{ exists: boolean }>;
  download: (
    remoteUrl: string,
    destination: string,
  ) => Promise<{ uri: string; status: number; mimeType?: string | null }>;
  remove: (uri: string) => Promise<void>;
};

const UNAVAILABLE_MESSAGE = 'This background track is unavailable right now.';

export async function resolveBackgroundTrackUri(
  track: BackgroundTrack,
  cache: BackgroundMusicCache,
): Promise<string> {
  if (!track.remoteUrl || !cache.cacheDirectory || track.key === 'none') {
    throw new Error(UNAVAILABLE_MESSAGE);
  }

  const version = track.cacheVersion ?? 'unversioned';
  const destination = `${cache.cacheDirectory}memento-background-${track.key}-${version}.mp3`;
  const cached = await cache.getInfo(destination);
  if (cached.exists) return destination;

  const downloaded = await cache.download(track.remoteUrl, destination);
  // The download saves whatever the server sends, error pages included. Keeping one
  // would replace the song for good, so anything but audio is thrown away.
  const ok = downloaded.status >= 200 && downloaded.status < 300;
  const isPage = Boolean(downloaded.mimeType?.startsWith('text/'));
  if (!downloaded.uri || !ok || isPage) {
    await cache.remove(downloaded.uri || destination).catch(() => {});
    throw new Error(UNAVAILABLE_MESSAGE);
  }
  return downloaded.uri;
}
