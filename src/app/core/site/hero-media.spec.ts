import { safeVideoSrc, youTubeEmbedUrl, youTubeId } from './hero-media';

describe('hero media', () => {
  it('reads the video id from every YouTube URL form', () => {
    for (const url of [
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      'https://youtube.com/watch?v=dQw4w9WgXcQ&t=10s',
      'https://m.youtube.com/watch?v=dQw4w9WgXcQ',
      'https://youtu.be/dQw4w9WgXcQ?si=abc',
      'https://www.youtube.com/shorts/dQw4w9WgXcQ',
      'https://www.youtube.com/embed/dQw4w9WgXcQ',
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
    ]) {
      expect(youTubeId(url)).toBe('dQw4w9WgXcQ');
    }
  });

  it('rejects non-YouTube hosts, bad ids and junk', () => {
    for (const url of [
      'https://evil.example/watch?v=dQw4w9WgXcQ',
      'https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ',
      'https://www.youtube.com/watch?v=short',
      'https://www.youtube.com/channel/dQw4w9WgXcQ',
      'javascript:alert(1)',
      'not a url',
      '',
      null,
    ]) {
      expect(youTubeId(url)).toBeNull();
    }
  });

  it('embeds through youtube-nocookie', () => {
    expect(youTubeEmbedUrl('dQw4w9WgXcQ')).toMatch(
      /^https:\/\/www\.youtube-nocookie\.com\/embed\/dQw4w9WgXcQ\?/,
    );
  });

  it('accepts only same-origin .mp4 paths', () => {
    expect(safeVideoSrc('/media/hero.mp4')).toBe('/media/hero.mp4');
    expect(safeVideoSrc('/media/Hero.MP4?v=2')).toBe('/media/Hero.MP4?v=2');
    expect(safeVideoSrc('//evil.example/x.mp4')).toBeNull();
    expect(safeVideoSrc('https://evil.example/x.mp4')).toBeNull();
    expect(safeVideoSrc('/media/hero.webm')).toBeNull();
    expect(safeVideoSrc(null)).toBeNull();
  });
});
