import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { DomSanitizer, type SafeResourceUrl } from '@angular/platform-browser';
import { youTubeEmbedUrl, youTubeThumbnail } from '../../../core/site/hero-media';
import { Icon } from '../icon/icon';

/**
 * "Lite" YouTube player: the video's thumbnail (i.ytimg.com, maxres → hq fallback) with a play
 * button in a 16:9 frame; the youtube-nocookie player is created only on click, in the same frame,
 * so nothing but the thumbnail loads from YouTube before the visitor asks for it. Used by the home
 * hero and (028) a news story's video. Test ids are `<testIdPrefix>-video`, `-video-thumb`, `-play`
 * and `-player`.
 */
@Component({
  selector: 'app-youtube-player',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <div
      class="relative aspect-video w-full overflow-hidden rounded-card bg-primary-dark"
      [attr.data-testid]="testIdPrefix() + '-video'"
    >
      @if (playing()) {
        <iframe
          class="absolute inset-0 block size-full border-0"
          [attr.data-testid]="testIdPrefix() + '-player'"
          [src]="embedUrl()"
          [title]="title()"
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowfullscreen
          referrerpolicy="strict-origin-when-cross-origin"
        ></iframe>
      } @else {
        <img
          class="absolute inset-0 block size-full object-cover"
          [attr.data-testid]="testIdPrefix() + '-video-thumb'"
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
          [attr.aria-label]="playLabel()"
          [attr.data-testid]="testIdPrefix() + '-play'"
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
  `,
})
export class YouTubePlayer {
  /** A validated 11-character YouTube id (`youTubeId()` in core/site/hero-media.ts). */
  readonly videoId = input.required<string>();
  /** The iframe's accessible title. */
  readonly title = input.required<string>();
  readonly playLabel = input.required<string>();
  readonly priority = input(false);
  readonly testIdPrefix = input('video');

  private readonly sanitizer = inject(DomSanitizer);
  protected readonly playing = signal(false);
  private readonly thumbSize = signal<'maxres' | 'hq'>('maxres');

  protected readonly thumbnail = computed(() => youTubeThumbnail(this.videoId(), this.thumbSize()));

  /** Safe: the id is validated against /^[\w-]{11}$/ by the caller and the host is fixed. */
  protected readonly embedUrl = computed<SafeResourceUrl>(() =>
    this.sanitizer.bypassSecurityTrustResourceUrl(youTubeEmbedUrl(this.videoId())),
  );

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
