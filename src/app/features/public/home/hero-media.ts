import { DIALOG_DATA } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { DomSanitizer, type SafeResourceUrl } from '@angular/platform-browser';
import { TranslocoPipe } from '@jsverse/transloco';
import type { Asset } from '../../../core/api/models';
import {
  HERO_MEDIA,
  type HeroMedia,
  safeVideoSrc,
  youTubeEmbedUrl,
  youTubeId,
} from '../../../core/site/hero-media';
import { DialogFrame, DialogService } from '../../../shared/ui/dialog/dialog';
import { Icon } from '../../../shared/ui/icon/icon';
import { Image } from '../../../shared/ui/image/image';

/** What the lightbox plays: a validated YouTube id or a same-origin MP4 path. */
export type HeroVideo = { kind: 'youtube'; id: string } | { kind: 'mp4'; src: string };

export function resolveHeroVideo(media: HeroMedia): HeroVideo | null {
  if (media.kind === 'youtube') {
    const id = youTubeId(media.url);
    return id ? { kind: 'youtube', id } : null;
  }
  if (media.kind === 'mp4') {
    const src = safeVideoSrc(media.src);
    return src ? { kind: 'mp4', src } : null;
  }
  return null;
}

/** The video lightbox: a 16:9 player in the app dialog frame (focus trap, Esc, focus restore). */
@Component({
  selector: 'app-hero-video-dialog',
  imports: [TranslocoPipe, DialogFrame],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-dialog-frame [heading]="'pages.home.videoTitle' | transloco" headingId="hero-video-title">
      <div class="bg-black aspect-video w-full overflow-hidden rounded-card">
        @if (video.kind === 'youtube') {
          <iframe
            class="block size-full border-0"
            [src]="embedUrl"
            [title]="'pages.home.videoTitle' | transloco"
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowfullscreen
            referrerpolicy="strict-origin-when-cross-origin"
          ></iframe>
        } @else {
          <video class="block size-full" [src]="video.src" controls autoplay playsinline></video>
        }
      </div>
    </app-dialog-frame>
  `,
})
export class HeroVideoDialog {
  protected readonly video = inject<HeroVideo>(DIALOG_DATA);
  /** Safe: the id is validated against /^[\w-]{11}$/ and the host is fixed. */
  protected readonly embedUrl: SafeResourceUrl | null =
    this.video.kind === 'youtube'
      ? inject(DomSanitizer).bypassSecurityTrustResourceUrl(youTubeEmbedUrl(this.video.id))
      : null;
}

/**
 * Home hero media (design A: framed, beside the text). Shows the CMS hero image, or — when
 * `HERO_MEDIA` is a video — that image as a poster with a play button that opens the player in a
 * lightbox. Nothing from YouTube or the MP4 loads before the click, so the poster stays the LCP.
 */
@Component({
  selector: 'app-hero-media',
  imports: [TranslocoPipe, Icon, Image],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'relative block' },
  template: `
    <app-image
      [asset]="asset()"
      [placeholder]="placeholder()"
      [aspect]="[5, 4]"
      [priority]="priority()"
      sizes="(min-width: 1024px) 560px, 100vw"
      imgClass="block w-full h-auto rounded-card"
    />
    @if (video(); as v) {
      <button
        type="button"
        class="group bg-black/15 hover:bg-black/25 absolute inset-0 flex cursor-pointer items-center justify-center rounded-card transition-colors focus-visible:outline-offset-4"
        [attr.aria-label]="'pages.home.playVideo' | transloco"
        aria-haspopup="dialog"
        data-testid="hero-play"
        (click)="play(v)"
      >
        <span
          class="bg-white flex size-18 items-center justify-center rounded-full text-primary shadow-[var(--shadow-md)] transition-transform duration-200 group-hover:scale-105 md:size-21"
        >
          <app-icon name="play" [size]="30" [directional]="false" class="translate-x-0.5" />
        </span>
      </button>
    }
  `,
})
export class HeroMediaView {
  readonly asset = input<Asset | null | undefined>(null);
  readonly placeholder = input('...');
  readonly priority = input(false);
  readonly media = input<HeroMedia>(HERO_MEDIA);

  private readonly dialog = inject(DialogService);
  protected readonly video = computed(() => resolveHeroVideo(this.media()));

  protected play(video: HeroVideo): void {
    this.dialog.open(HeroVideoDialog, {
      data: video,
      ariaLabelledBy: 'hero-video-title',
      width: 'min(960px, calc(100vw - 32px))',
    });
  }
}
