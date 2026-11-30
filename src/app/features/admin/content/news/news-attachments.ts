import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';
import { ContentApi, type PostAttachmentRow } from '../../../../core/api/admin/content-api';
import { problemMessageKey, toApiProblem } from '../../../../core/api/problem';
import { fileUrl } from '../../../../core/api/public-api';
import type { Id } from '../../../../core/api/models';
import { FileSizePipe } from '../../../../shared/pipes/format';
import { Button, IconButton } from '../../../../shared/ui/button/button';
import { DialogService } from '../../../../shared/ui/dialog/dialog';
import { Icon } from '../../../../shared/ui/icon/icon';
import { ToastService } from '../../../../shared/ui/toast/toast';
import { confirmAction } from '../../shared/confirm-dialog';

/** The API's PDF limit (safeer_api media.service.ts MAX_PDF_BYTES). */
export const ATTACHMENT_MAX_BYTES = 10 * 1024 * 1024;

/**
 * 027: the PDFs attached to a news story. Uploaded here, never through the media library (the API
 * keeps them out of it). Each has an Arabic title (required) and an English one; rows can be
 * renamed, moved up/down and deleted. Shown once the story exists (it needs an id).
 */
@Component({
  selector: 'app-news-attachments',
  imports: [TranslocoPipe, FileSizePipe, Button, IconButton, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <section
      class="card flex flex-col gap-5"
      aria-labelledby="news-files-title"
      data-testid="news-attachments"
    >
      <div class="flex flex-col gap-1">
        <h2 id="news-files-title" class="t-h4">
          {{ 'admin.content.news.files.title' | transloco }}
        </h2>
        <p class="field-hint m-0">{{ 'admin.content.news.files.hint' | transloco }}</p>
      </div>

      @if (!postId()) {
        <p class="note m-0" data-testid="news-files-save-first">
          {{ 'admin.content.news.files.saveFirst' | transloco }}
        </p>
      } @else {
        @if (rows().length) {
          <ul class="m-0 flex list-none flex-col gap-3 p-0" data-testid="news-files-list">
            @for (r of rows(); track r.id; let i = $index, last = $last) {
              <li
                class="flex flex-col gap-3 rounded-2xl border border-border p-4"
                data-testid="news-file"
              >
                <div class="flex flex-wrap items-center gap-3">
                  <span class="icon-tile size-10 shrink-0 rounded-xl">
                    <app-icon name="file-text" [size]="20" />
                  </span>
                  <div class="flex min-w-0 flex-1 basis-40 flex-col">
                    <a
                      class="font-bold break-words"
                      [href]="href(r)"
                      target="_blank"
                      rel="noopener"
                      >{{ r.titleAr }}</a
                    >
                    <span class="t-caption" dir="auto"
                      >{{ r.titleEn || '—' }} · {{ r.asset.sizeBytes | fileSize }}</span
                    >
                  </div>
                  @if (canManage()) {
                    <button
                      [appIconButton]="'admin.content.news.files.moveUp' | transloco"
                      type="button"
                      [disabled]="busy() || i === 0"
                      (click)="move(i, -1)"
                    >
                      <app-icon name="arrow-up" />
                    </button>
                    <button
                      [appIconButton]="'admin.content.news.files.moveDown' | transloco"
                      type="button"
                      [disabled]="busy() || last"
                      (click)="move(i, 1)"
                    >
                      <app-icon name="arrow-down" />
                    </button>
                    <button
                      [appIconButton]="'admin.content.news.files.rename' | transloco"
                      type="button"
                      [disabled]="busy()"
                      [attr.aria-expanded]="editing() === r.id"
                      (click)="startEdit(r)"
                    >
                      <app-icon name="pencil" />
                    </button>
                  }
                  @if (canDelete()) {
                    <button
                      [appIconButton]="'admin.common.delete' | transloco"
                      type="button"
                      [disabled]="busy()"
                      (click)="remove(r)"
                    >
                      <app-icon name="trash-2" />
                    </button>
                  }
                </div>
                @if (editing() === r.id) {
                  <form class="grid gap-3 md:grid-cols-2" novalidate (submit)="saveEdit($event, r)">
                    <div class="flex flex-col gap-1">
                      <label class="field-label" [for]="'file-title-ar-' + r.id">{{
                        'admin.content.news.files.titleAr' | transloco
                      }}</label>
                      <input
                        class="control"
                        dir="rtl"
                        maxlength="191"
                        [id]="'file-title-ar-' + r.id"
                        [value]="editAr()"
                        (input)="editAr.set($any($event.target).value)"
                      />
                    </div>
                    <div class="flex flex-col gap-1">
                      <label class="field-label" [for]="'file-title-en-' + r.id">{{
                        'admin.content.news.files.titleEn' | transloco
                      }}</label>
                      <input
                        class="control"
                        dir="ltr"
                        maxlength="191"
                        [id]="'file-title-en-' + r.id"
                        [value]="editEn()"
                        (input)="editEn.set($any($event.target).value)"
                      />
                    </div>
                    <div class="flex flex-wrap gap-3 md:col-span-2">
                      <button
                        appButton
                        size="sm"
                        type="submit"
                        [disabled]="busy() || !editAr().trim()"
                      >
                        {{ 'common.save' | transloco }}
                      </button>
                      <button
                        appButton
                        variant="line"
                        size="sm"
                        type="button"
                        (click)="editing.set(null)"
                      >
                        {{ 'common.cancel' | transloco }}
                      </button>
                    </div>
                  </form>
                }
              </li>
            }
          </ul>
        } @else if (loaded()) {
          <p class="t-small m-0 text-text-muted" data-testid="news-files-empty">
            {{ 'admin.content.news.files.empty' | transloco }}
          </p>
        }

        @if (canManage()) {
          <form
            class="grid gap-3 border-t border-border pt-5 md:grid-cols-2"
            novalidate
            (submit)="add($event)"
            data-testid="news-file-add"
          >
            <div class="flex flex-col gap-1">
              <label class="field-label" for="news-file-title-ar"
                >{{ 'admin.content.news.files.titleAr' | transloco }}
                <span class="text-alert" aria-hidden="true">*</span></label
              >
              <input
                id="news-file-title-ar"
                class="control"
                dir="rtl"
                maxlength="191"
                required
                [value]="titleAr()"
                (input)="titleAr.set($any($event.target).value)"
              />
            </div>
            <div class="flex flex-col gap-1">
              <label class="field-label" for="news-file-title-en">{{
                'admin.content.news.files.titleEn' | transloco
              }}</label>
              <input
                id="news-file-title-en"
                class="control"
                dir="ltr"
                maxlength="191"
                [value]="titleEn()"
                (input)="titleEn.set($any($event.target).value)"
              />
            </div>
            <div class="flex flex-col gap-1 md:col-span-2">
              <label class="field-label" for="news-file-input">{{
                'admin.content.news.files.file' | transloco
              }}</label>
              <input
                #fileInput
                id="news-file-input"
                class="control !h-auto py-2"
                type="file"
                accept="application/pdf,.pdf"
                aria-describedby="news-file-hint"
                (change)="pick($any($event.target).files)"
              />
              <p class="field-hint m-0" id="news-file-hint">
                {{ 'admin.content.news.files.limit' | transloco }}
              </p>
            </div>
            @if (error(); as e) {
              <p
                class="note note-warn m-0 md:col-span-2"
                role="alert"
                data-testid="news-file-error"
              >
                {{ e }}
              </p>
            }
            <div class="md:col-span-2">
              <button
                appButton
                variant="soft"
                type="submit"
                [busy]="busy()"
                [disabled]="busy() || !file() || !titleAr().trim()"
                (click)="pendingInput = fileInput"
              >
                <app-icon name="cloud-upload" [size]="16" />{{
                  'admin.content.news.files.add' | transloco
                }}
              </button>
            </div>
          </form>
        }
      }
    </section>
  `,
})
export class NewsAttachments {
  readonly postId = input<Id | null>(null);
  readonly canManage = input(false);
  readonly canDelete = input(false);

  private readonly api = inject(ContentApi);
  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);
  private readonly t = inject(TranslocoService);

  protected readonly rows = signal<PostAttachmentRow[]>([]);
  protected readonly loaded = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly file = signal<File | null>(null);
  protected readonly titleAr = signal('');
  protected readonly titleEn = signal('');
  protected readonly editing = signal<Id | null>(null);
  protected readonly editAr = signal('');
  protected readonly editEn = signal('');
  protected pendingInput: HTMLInputElement | null = null;

  constructor() {
    effect(() => {
      const id = this.postId();
      untracked(() => {
        this.rows.set([]);
        this.loaded.set(false);
        if (id) void this.load(id);
      });
    });
  }

  protected href(r: PostAttachmentRow): string {
    return fileUrl(r.asset.publicId);
  }

  protected pick(files: FileList | null): void {
    const f = files?.[0] ?? null;
    this.error.set(null);
    if (f && f.size > ATTACHMENT_MAX_BYTES) {
      this.error.set(this.t.translate('admin.content.news.files.tooBig'));
      this.file.set(null);
      return;
    }
    if (f && !/\.pdf$/i.test(f.name) && f.type !== 'application/pdf') {
      this.error.set(this.t.translate('admin.content.news.files.notPdf'));
      this.file.set(null);
      return;
    }
    this.file.set(f);
  }

  protected async add(event: Event): Promise<void> {
    event.preventDefault();
    const id = this.postId();
    const file = this.file();
    const titleAr = this.titleAr().trim();
    if (!id || !file || !titleAr || this.busy()) return;
    this.busy.set(true);
    this.error.set(null);
    try {
      const row = await firstValueFrom(
        this.api.addNewsAttachment(id, file, titleAr, this.titleEn().trim() || null),
      );
      this.rows.update((rows) => [...rows, row]);
      this.titleAr.set('');
      this.titleEn.set('');
      this.file.set(null);
      if (this.pendingInput) this.pendingInput.value = '';
      this.toasts.success(this.t.translate('admin.content.news.files.added'));
    } catch (error) {
      const problem = toApiProblem(error);
      this.error.set(
        problem.status === 422
          ? this.t.translate('admin.content.news.files.notPdf')
          : this.t.translate(problemMessageKey(problem)),
      );
    } finally {
      this.busy.set(false);
    }
  }

  protected startEdit(r: PostAttachmentRow): void {
    if (this.editing() === r.id) {
      this.editing.set(null);
      return;
    }
    this.editAr.set(r.titleAr);
    this.editEn.set(r.titleEn ?? '');
    this.editing.set(r.id);
  }

  protected async saveEdit(event: Event, r: PostAttachmentRow): Promise<void> {
    event.preventDefault();
    const id = this.postId();
    const titleAr = this.editAr().trim();
    if (!id || !titleAr) return;
    await this.run(async () => {
      const saved = await firstValueFrom(
        this.api.updateNewsAttachment(id, r.id, { titleAr, titleEn: this.editEn().trim() || null }),
      );
      this.rows.update((rows) =>
        rows.map((x) =>
          x.id === r.id ? { ...x, titleAr: saved.titleAr, titleEn: saved.titleEn } : x,
        ),
      );
      this.editing.set(null);
      this.toasts.success(this.t.translate('admin.content.saved'));
    });
  }

  protected async move(index: number, delta: -1 | 1): Promise<void> {
    const id = this.postId();
    const rows = [...this.rows()];
    const to = index + delta;
    if (!id || to < 0 || to >= rows.length) return;
    [rows[index], rows[to]] = [rows[to], rows[index]];
    await this.run(async () => {
      const saved = await firstValueFrom(
        this.api.reorderNewsAttachments(
          id,
          rows.map((r) => r.id),
        ),
      );
      this.rows.set(saved);
    });
  }

  protected async remove(r: PostAttachmentRow): Promise<void> {
    const id = this.postId();
    if (!id) return;
    const ok = await confirmAction(this.dialogs, {
      heading: this.t.translate('admin.common.confirmDelete'),
      body: this.t.translate('admin.content.news.files.deleteConfirm', { title: r.titleAr }),
      confirm: this.t.translate('admin.common.delete'),
      danger: true,
    });
    if (!ok) return;
    await this.run(async () => {
      await firstValueFrom(this.api.deleteNewsAttachment(id, r.id));
      this.rows.update((rows) => rows.filter((x) => x.id !== r.id));
      this.toasts.success(this.t.translate('admin.content.deleted'));
    });
  }

  private async load(id: Id): Promise<void> {
    try {
      const rows = await firstValueFrom(this.api.newsAttachments(id));
      if (this.postId() === id) this.rows.set(rows);
    } catch (error) {
      this.error.set(this.t.translate(problemMessageKey(toApiProblem(error))));
    } finally {
      this.loaded.set(true);
    }
  }

  private async run(fn: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    try {
      await fn();
    } catch (error) {
      this.toasts.error(this.t.translate(problemMessageKey(toApiProblem(error))));
    } finally {
      this.busy.set(false);
    }
  }
}
