import { coverFrame } from './cover-shape';

describe('coverFrame (027)', () => {
  it('frames each shape at its social-media ratio', () => {
    expect(coverFrame('landscape').aspect).toEqual([16, 9]);
    expect(coverFrame('square').aspect).toEqual([1, 1]);
    expect(coverFrame('portrait').aspect).toEqual([4, 5]);
    expect(coverFrame('portrait').imgClass).toContain('aspect-[4/5]');
    expect(coverFrame('square').imgClass).toContain('aspect-square');
  });

  it('falls back to landscape when the API sends no shape', () => {
    expect(coverFrame(undefined).shape).toBe('landscape');
    expect(coverFrame(null).imgClass).toContain('aspect-video');
  });

  it('caps square and portrait covers so they never fill a wide screen', () => {
    expect(coverFrame('landscape').frameClass).not.toContain('max-w');
    expect(coverFrame('square').frameClass).toContain('max-w-');
    expect(coverFrame('portrait').frameClass).toContain('max-w-');
  });
});
