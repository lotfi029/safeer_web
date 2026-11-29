/**
 * The home hero's video: a YouTube link set in the dashboard (page section `videoUrl`, safeer_api
 * migration 026, validated there by `youtubeVideoUrl()`). With a valid link the hero shows the
 * video's YouTube thumbnail with a play button, and the youtube-nocookie player only after a click;
 * without one it shows the section image. Only the 11-character id is ever put into a URL.
 */
const YOUTUBE_ID = /^[\w-]{11}$/;

/** The 11-character video id of a YouTube URL, or null when it isn't one. */
export function youTubeId(url: string | null | undefined): string | null {
  if (!url) return null;
  let parsed: URL;
  try {
    parsed = new URL(url.trim());
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
  const host = parsed.hostname.replace(/^(www|m)\./, '');
  let id: string | null = null;
  if (host === 'youtu.be') {
    id = parsed.pathname.slice(1).split('/')[0];
  } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const [, first, second] = parsed.pathname.split('/');
    id =
      first === 'watch'
        ? parsed.searchParams.get('v')
        : ['embed', 'shorts', 'live'].includes(first)
          ? second
          : null;
  }
  return id && YOUTUBE_ID.test(id) ? id : null;
}

/** Frame host the CSP allows for the hero video (`src/server/security-headers.ts`). */
export const VIDEO_FRAME_ORIGINS: readonly string[] = ['https://www.youtube-nocookie.com'];

/** The privacy-enhanced embed URL (no cookies until play), autoplaying since it opens on click. */
export function youTubeEmbedUrl(id: string): string {
  return `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1`;
}

/** Image host the CSP allows for the video thumbnail (`src/server/security-headers.ts`). */
export const VIDEO_IMAGE_ORIGINS: readonly string[] = ['https://i.ytimg.com'];

/**
 * The video's YouTube thumbnail. `maxresdefault` (1280×720) exists for most videos; `hqdefault`
 * (480×360) always does, so it is the fallback when the large one fails to load.
 */
export function youTubeThumbnail(id: string, size: 'maxres' | 'hq' = 'maxres'): string {
  return `https://i.ytimg.com/vi/${id}/${size === 'maxres' ? 'maxresdefault' : 'hqdefault'}.jpg`;
}
