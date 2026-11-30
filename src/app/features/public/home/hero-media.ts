import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import type { Asset } from '../../../core/api/models';
import { youTubeId } from '../../../core/site/hero-media';
import { Image } from '../../../shared/ui/image/image';
import { YouTubePlayer } from '../../../shared/ui/video/youtube-player';

/**
 * Home hero media (design A: framed, beside the text).
 *
 * - No video link (or an invalid one): the CMS hero image, as before.
 * - A YouTube link (page section `videoUrl`, set in the dashboard): the shared lite YouTube player
 *   (thumbnail + play button; the youtube-nocookie player only on click).
 */
@Component({
  selector: 'app-hero-media',
  imports: [TranslocoPipe, Image, YouTubePlayer],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'relative block' },
  template: `
    @if (videoId(); as id) {
      <app-youtube-player
        testIdPrefix="hero"
        [videoId]="id"
        [title]="'pages.home.videoTitle' | transloco"
        [playLabel]="'pages.home.playVideo' | transloco"
        [priority]="priority()"
      />
    } @else {
      <app-image
        [asset]="asset()"
        [placeholder]="placeholder()"
        [aspect]="[5, 4]"
        [priority]="priority()"
        sizes="(min-width: 1024px) 560px, 100vw"
        imgClass="block w-full h-auto rounded-card"
      />
    }
  `,
})
export class HeroMediaView {
  readonly asset = input<Asset | null | undefined>(null);
  readonly placeholder = input('...');
  readonly priority = input(false);
  /** The section's YouTube link; anything that isn't one falls back to the image. */
  readonly videoUrl = input<string | null | undefined>(null);

  protected readonly videoId = computed(() => youTubeId(this.videoUrl()));
}
