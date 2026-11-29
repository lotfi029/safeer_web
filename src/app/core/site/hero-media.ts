/**
 * What the home hero shows beside its text: the CMS hero image, or a video (never both). A video
 * shows the CMS hero image as its poster with a play button; the player loads only on click.
 *
 * The API has no video field yet (the media library takes images only), so the choice lives here:
 *   { kind: 'image' }
 *   { kind: 'youtube', url: 'https://www.youtube.com/watch?v=…' }   (or youtu.be/…, /shorts/…)
 *   { kind: 'mp4', src: '/media/hero.mp4' }                         (file in public/media/)
 */
export type HeroMedia =
  { kind: 'image' } | { kind: 'youtube'; url: string } | { kind: 'mp4'; src: string };

export const HERO_MEDIA: HeroMedia = { kind: 'image' };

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

/** Same-origin MP4 paths only (`/media/hero.mp4`); anything else is dropped. */
export function safeVideoSrc(src: string | null | undefined): string | null {
  const value = src?.trim() ?? '';
  return /^\/(?!\/)[^?#]*\.mp4(\?[^#]*)?$/i.test(value) ? value : null;
}
