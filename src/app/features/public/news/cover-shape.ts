import type { CoverShape } from '../../../core/api/models';

/** 027: how the article frames a post's cover. Feed cards always stay 16:9. */
export interface CoverFrame {
  shape: CoverShape;
  aspect: [number, number];
  /** Classes on the `<img>`: the aspect ratio, cropped to fill it. */
  imgClass: string;
  /** Square and portrait covers are centred and capped so they don't fill the screen. */
  frameClass: string;
}

const FRAMES: Record<CoverShape, CoverFrame> = {
  landscape: {
    shape: 'landscape',
    aspect: [16, 9],
    imgClass: 'block w-full h-auto aspect-video object-cover',
    frameClass: 'w-full',
  },
  square: {
    shape: 'square',
    aspect: [1, 1],
    imgClass: 'block w-full h-auto aspect-square object-cover',
    frameClass: 'w-full max-w-[560px] self-center',
  },
  portrait: {
    shape: 'portrait',
    aspect: [4, 5],
    imgClass: 'block w-full h-auto aspect-[4/5] object-cover',
    frameClass: 'w-full max-w-[480px] self-center',
  },
};

export function coverFrame(shape: CoverShape | null | undefined): CoverFrame {
  return FRAMES[shape ?? 'landscape'] ?? FRAMES.landscape;
}
