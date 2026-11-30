import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';
import { ContentApi, type MediaAsset } from '../../../../core/api/admin/content-api';
import { problemMessageKey, toApiProblem } from '../../../../core/api/problem';
import type { Id } from '../../../../core/api/models';
import { fileUrl } from '../../../../core/api/public-api';
import { youTubeId, youTubeThumbnail } from '../../../../core/site/hero-media';
import { FileSizePipe } from '../../../../shared/pipes/format';
import { Button } from '../../../../shared/ui/button/button';
import { DialogService } from '../../../../shared/ui/dialog/dialog';
import { Icon } from '../../../../shared/ui/icon/icon';
import { ToastService } from '../../../../shared/ui/toast/toast';
import { confirmAction } from '../../shared/confirm-dialog';

/** The API's video limit (safeer_api media.service.ts MAX_VIDEO_BYTES). */
export const VIDEO_MAX_BYTES = 50 * 1024 * 1024;

type Mode = 'youtube' | 'file';

/**
 * 028: a news story's one video, shown in place of the cover on the story page: a YouTube link
 * (PATCH the story's `videoUrl`) or an uploaded MP4 (≤ 50 MB, `admin/news/:id/video`, never in the
 * media library). Shown once the story exists. To switch kinds, the current video is removed first.
 */
@Component({
  selector: 'app-news-video',
  imports: [TranslocoPipe, FileSizePipe, Button, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <section
      class="card flex flex-col gap-5"
      aria-labelledby="news-video-title"
      data-testid="news-video"
    >
      <div class="flex flex-col gap-1">
        <h2 id="news-video-title" class="t-h4">
          {{ 'admin.content.news.video.title' | transloco }}
        </h2>
        <p class="field-hint m-0">{{ 'admin.content.news.video.hint' | transloco }}</p>
      </div>

      @if (!postId()) {
        <p class="note m-0">{{ 'admin.content.news.video.saveFirst' | transloco }}</p>
      } @else if (linkId(); as id) {
        <div class="flex flex-wrap items-center gap-4" data-testid="news-video-current">
          <img
            class="aspect-video w-40 rounded-xl object-cover"
            alt=""
            width="160"
            height="90"
            [src]="thumb(id)"
          />
          <div class="flex min-w-0 flex-1 basis-48 flex-col gap-1">
            <span class="font-bold text-heading">{{
              'admin.content.news.video.youtube' | transloco
            }}</span>
            <a class="t-small break-all" dir="ltr" [href]="link()" target="_blank" rel="noopener">{{
              link()
            }}</a>
          </div>
          @if (canManage()) {
            <button
              appButton
              variant="line"
              size="sm"
              type="button"
              [disabled]="busy()"
              (click)="removeLink()"
            >
              <app-icon name="trash-2" [size]="16" />{{
                'admin.content.news.video.remove' | transloco
              }}
            </button>
          }
        </div>
      } @else if (asset(); as a) {
        <div class="flex flex-col gap-3" data-testid="news-video-current">
          <video
            class="aspect-video w-full max-w-md rounded-xl bg-primary-dark"
            controls
            preload="metadata"
            [attr.aria-label]="a.originalName"
          >
            <source [src]="fileHref(a.publicId)" type="video/mp4" />
          </video>
          <div class="flex flex-wrap items-center gap-3">
            <span class="t-small min-w-0 break-all" dir="auto"
              >{{ a.originalName }} · {{ a.sizeBytes | fileSize }}</span
            >
            <span class="grow"></span>
            @if (canDelete()) {
              <button
                appButton
                variant="line"
                size="sm"
                type="button"
                [disabled]="busy()"
                (click)="removeFile()"
              >
                <app-icon name="trash-2" [size]="16" />{{
                  'admin.content.news.video.remove' | transloco
                }}
              </button>
            }
          </div>
        </div>
      } @else if (canManage()) {
        <div
          class="flex flex-wrap gap-2"
          role="radiogroup"
          [attr.aria-label]="'admin.content.news.video.kind' | transloco"
        >
          @for (m of modes; track m) {
            <label class="choice">
              <input
                type="radio"
                name="news-video-kind"
                [value]="m"
                [checked]="mode() === m"
                (change)="mode.set(m); error.set(null)"
              />
              <span>{{ 'admin.content.news.video.modes.' + m | transloco }}</span>
            </label>
          }
        </div>

        @if (mode() === 'youtube') {
          <form class="flex flex-col gap-2" novalidate (submit)="saveLink($event)">
            <label class="field-label" for="news-video-link">{{
              'admin.content.news.video.link' | transloco
            }}</label>
            <input
              id="news-video-link"
              class="control"
              dir="ltr"
              type="url"
              inputmode="url"
              maxlength="255"
              placeholder="https://www.youtube.com/watch?v=…"
              aria-describedby="news-video-link-hint"
              [value]="draftLink()"
              (input)="draftLink.set($any($event.target).value)"
            />
            <p class="field-hint m-0" id="news-video-link-hint">
              {{ 'admin.content.news.video.linkHint' | transloco }}
              <span dir="ltr" class="inline-block"
                >youtube.com/watch?v=… · youtu.be/… · youtube.com/shorts/…</span
              >
            </p>
            <div>
              <button
                appButton
                variant="soft"
                type="submit"
                [busy]="busy()"
                [disabled]="busy() || !draftLink().trim()"
              >
                {{ 'admin.content.news.video.saveLink' | transloco }}
              </button>
            </div>
          </form>
        } @else {
          <form class="flex flex-col gap-2" novalidate (submit)="upload($event, fileInput)">
            <label class="field-label" for="news-video-file">{{
              'admin.content.news.video.file' | transloco
            }}</label>
            <input
              #fileInput
              id="news-video-file"
              class="control !h-auto py-2"
              type="file"
              accept="video/mp4,.mp4"
              aria-describedby="news-video-file-hint"
              (change)="pick($any($event.target).files)"
            />
            <p class="field-hint m-0" id="news-video-file-hint">
              {{ 'admin.content.news.video.limit' | transloco }}
            </p>
            <div>
              <button
                appButton
                variant="soft"
                type="submit"
                [busy]="busy()"
                [disabled]="busy() || !file()"
              >
                <app-icon name="cloud-upload" [size]="16" />{{
                  'admin.content.news.video.upload' | transloco
                }}
              </button>
            </div>
          </form>
        }
      } @else {
        <p class="t-small m-0 text-text-muted">{{ 'admin.content.news.video.none' | transloco }}</p>
      }

      @if (error(); as e) {
        <p class="note note-warn m-0" role="alert" data-testid="news-video-error">{{ e }}</p>
      }
    </section>
  `,
})
export class NewsVideo {
  readonly postId = input<Id | null>(null);
  /** The story's YouTube link and uploaded MP4, as the admin GET returns them. */
  readonly initialLink = input<string | null>(null);
  readonly initialAsset = input<MediaAsset | null>(null);
  readonly canManage = input(false);
  readonly canDelete = input(false);

  private readonly api = inject(ContentApi);
  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);
  private readonly t = inject(TranslocoService);

  protected readonly modes: Mode[] = ['youtube', 'file'];
  protected readonly mode = signal<Mode>('youtube');
  protected readonly link = signal<string | null>(null);
  protected readonly asset = signal<MediaAsset | null>(null);
  protected readonly draftLink = signal('');
  protected readonly file = signal<File | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly linkId = computed(() => youTubeId(this.link()));

  constructor() {
    // Only a different story resets the panel: the editor's row after a plain save (PATCH) has no
    // `videoAsset`, and this panel already holds the current video.
    effect(() => {
      const id = this.postId();
      untracked(() => {
        if (!id) return;
        this.link.set(this.initialLink());
        this.asset.set(this.initialAsset());
        this.error.set(null);
      });
    });
  }

  protected thumb(id: string): string {
    return youTubeThumbnail(id, 'hq');
  }

  protected fileHref(publicId: string): string {
    return fileUrl(publicId);
  }

  protected pick(files: FileList | null): void {
    const f = files?.[0] ?? null;
    this.error.set(null);
    if (f && f.size > VIDEO_MAX_BYTES) {
      this.error.set(this.t.translate('admin.content.news.video.tooBig'));
      this.file.set(null);
      return;
    }
    if (f && !/\.mp4$/i.test(f.name) && f.type !== 'video/mp4') {
      this.error.set(this.t.translate('admin.content.news.video.notMp4'));
      this.file.set(null);
      return;
    }
    this.file.set(f);
  }

  protected async saveLink(event: Event): Promise<void> {
    event.preventDefault();
    const id = this.postId();
    const value = this.draftLink().trim();
    if (!id || !value) return;
    if (!youTubeId(value)) {
      this.error.set(this.t.translate('admin.content.news.video.badLink'));
      return;
    }
    await this.run(async () => {
      const row = await firstValueFrom(this.api.update('news', id, { videoUrl: value }));
      this.link.set((row['videoUrl'] as string | null) ?? value);
      this.draftLink.set('');
      this.toasts.success(this.t.translate('admin.content.news.video.saved'));
    });
  }

  protected async upload(event: Event, input: HTMLInputElement): Promise<void> {
    event.preventDefault();
    const id = this.postId();
    const file = this.file();
    if (!id || !file) return;
    await this.run(async () => {
      const res = await firstValueFrom(this.api.uploadNewsVideo(id, file));
      this.asset.set(res.videoAsset);
      this.file.set(null);
      input.value = '';
      this.toasts.success(this.t.translate('admin.content.news.video.saved'));
    });
  }

  protected async removeLink(): Promise<void> {
    const id = this.postId();
    if (!id || !(await this.confirm())) return;
    await this.run(async () => {
      await firstValueFrom(this.api.update('news', id, { videoUrl: null }));
      this.link.set(null);
      this.toasts.success(this.t.translate('admin.content.news.video.removed'));
    });
  }

  protected async removeFile(): Promise<void> {
    const id = this.postId();
    if (!id || !(await this.confirm())) return;
    await this.run(async () => {
      await firstValueFrom(this.api.deleteNewsVideo(id));
      this.asset.set(null);
      this.toasts.success(this.t.translate('admin.content.news.video.removed'));
    });
  }

  private confirm(): Promise<boolean> {
    return confirmAction(this.dialogs, {
      heading: this.t.translate('admin.common.confirmDelete'),
      body: this.t.translate('admin.content.news.video.removeConfirm'),
      confirm: this.t.translate('admin.content.news.video.remove'),
      danger: true,
    });
  }

  private async run(fn: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      await fn();
    } catch (error) {
      const problem = toApiProblem(error);
      this.error.set(
        problem.status === 422 || (problem.status === 400 && this.mode() === 'file')
          ? this.t.translate('admin.content.news.video.notMp4')
          : problem.status === 400 && this.mode() === 'youtube'
            ? this.t.translate('admin.content.news.video.badLink')
            : this.t.translate(problemMessageKey(problem)),
      );
    } finally {
      this.busy.set(false);
    }
  }
}
