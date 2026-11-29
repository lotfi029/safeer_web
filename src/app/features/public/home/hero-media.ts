import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { DomSanitizer, type SafeResourceUrl } from '@angular/platform-browser';
import { TranslocoPipe } from '@jsverse/transloco';
import type { Asset } from '../../../core/api/models';
import { youTubeEmbedUrl, youTubeId, youTubeThumbnail } from '../../../core/site/hero-media';
import { Icon } from '../../../shared/ui/icon/icon';
import { Image } from '../../../shared/ui/image/image';

/**
 * Home hero media (design A: framed, beside the text).
 *
 * - No video link (or an invalid one): the CMS hero image, as before.
 * - A YouTube link (page section `videoUrl`, set in the dashboard): the video's YouTube thumbnail
 *   in a 16:9 frame with a play button. The youtube-nocookie player is created only on click, in the
 *   same frame, so nothing but the thumbnail loads from YouTube before the visitor asks for it.
 */
@Component({
  selector: 'app-hero-media',
  imports: [TranslocoPipe, Icon, Image],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'relative block' },
  template: `
    @if (videoId(); as id) {
      <div
        class="relative aspect-video w-full overflow-hidden rounded-card bg-primary-dark"
        data-testid="hero-video"
      >
        @if (playing()) {
          <iframe
            class="absolute inset-0 block size-full border-0"
            data-testid="hero-player"
            [src]="embedUrl()"
            [title]="'pages.home.videoTitle' | transloco"
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowfullscreen
            referrerpolicy="strict-origin-when-cross-origin"
          ></iframe>
        } @else {
          <img
            class="absolute inset-0 block size-full object-cover"
            data-testid="hero-video-thumb"
            alt=""
            width="1280"
            height="720"
            decoding="async"
            [src]="thumbnail()"
            [attr.fetchpriority]="priority() ? 'high' : null"
            [attr.loading]="priority() ? null : 'lazy'"
            (load)="onThumbLoad($event)"
            (error)="useFallbackThumb()"
          />
          <button
            type="button"
            class="group absolute inset-0 flex cursor-pointer items-center justify-center bg-primary-dark/20 transition-colors hover:bg-primary-dark/30 focus-visible:outline-offset-4"
            [attr.aria-label]="'pages.home.playVideo' | transloco"
            data-testid="hero-play"
            (click)="playing.set(true)"
          >
            <span
              class="flex size-18 items-center justify-center rounded-full bg-on-primary text-primary shadow-[var(--shadow-md)] transition-transform duration-200 group-hover:scale-105 md:size-21"
            >
              <app-icon name="play" [size]="30" [directional]="false" class="translate-x-0.5" />
            </span>
          </button>
        }
      </div>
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

  private readonly sanitizer = inject(DomSanitizer);
  protected readonly videoId = computed(() => youTubeId(this.videoUrl()));
  protected readonly playing = signal(false);
  private readonly thumbSize = signal<'maxres' | 'hq'>('maxres');

  protected readonly thumbnail = computed(() => {
    const id = this.videoId();
    return id ? youTubeThumbnail(id, this.thumbSize()) : '';
  });

  /** Safe: the id is validated against /^[\w-]{11}$/ and the host is fixed. */
  protected readonly embedUrl = computed<SafeResourceUrl | null>(() => {
    const id = this.videoId();
    return id ? this.sanitizer.bypassSecurityTrustResourceUrl(youTubeEmbedUrl(id)) : null;
  });

  /** YouTube answers a missing `maxresdefault` with a 120×90 grey image, not always an error. */
  protected onThumbLoad(event: Event): void {
    const img = event.target as HTMLImageElement;
    if (this.thumbSize() === 'maxres' && img.naturalWidth > 0 && img.naturalWidth <= 120) {
      this.thumbSize.set('hq');
    }
  }

  protected useFallbackThumb(): void {
    if (this.thumbSize() === 'maxres') this.thumbSize.set('hq');
  }
}
