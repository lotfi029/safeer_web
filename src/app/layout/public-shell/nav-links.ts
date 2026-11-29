import { computed, inject, Injectable } from '@angular/core';
import { LocaleService } from '../../core/i18n/locale.service';
import { aboutLinks, type NavMenuLink } from '../../core/site/about';
import { governanceLinks } from '../../core/site/governance';
import { navLabel, pathForNavSlug } from '../../core/site/nav-routes';
import { SiteStore } from '../../core/site/site.store';

export interface ShellNavLink {
  slug: string;
  /** The API page title (drawer). */
  label: string;
  /** W5: the short header-bar label, falling back to `label`. */
  shortLabel: string;
  link: string;
  /** `home` must match exactly, others by prefix. */
  exact: boolean;
}

/**
 * Header bar slugs, in display order (owner's order, not API order): the full API nav does not fit
 * a header at 1100px, so the bar shows these primary pages (only if published). Contact is not a
 * nav entry: the header's CTA button links to it.
 */
export const HEADER_ORDER: readonly string[] = [
  'home',
  'about',
  'governance',
  'work',
  'news',
  'partners',
];
export const HEADER_SLUGS: ReadonlySet<string> = new Set(HEADER_ORDER);

/** Slugs never listed as nav links (header bar or drawer): reached through the CTA button. */
const CTA_SLUGS: ReadonlySet<string> = new Set(['contact']);

/** The header order first, then the remaining entries in API order. */
function byHeaderOrder(a: ShellNavLink, b: ShellNavLink): number {
  const rank = (l: ShellNavLink) => {
    const i = HEADER_ORDER.indexOf(l.slug);
    return i === -1 ? HEADER_ORDER.length : i;
  };
  return rank(a) - rank(b);
}

/** Header/drawer navigation built from `GET /site` → `nav` (API order, published pages only). */
@Injectable({ providedIn: 'root' })
export class ShellNav {
  private readonly site = inject(SiteStore);
  private readonly locale = inject(LocaleService);

  /** Drawer list: the header order first, then the other published pages; never the CTA pages. */
  readonly links = computed<ShellNavLink[]>(() =>
    (this.site.site()?.nav ?? [])
      .flatMap((item) => {
        const path = pathForNavSlug(item.slug);
        return path && !CTA_SLUGS.has(item.slug)
          ? [
              {
                slug: item.slug,
                label: item.label,
                shortLabel: navLabel(item.slug, this.locale.lang(), item.label),
                link: this.locale.link(path),
                exact: path === '/',
              },
            ]
          : [];
      })
      .sort(byHeaderOrder),
  );

  readonly headerLinks = computed(() => this.links().filter((l) => HEADER_SLUGS.has(l.slug)));

  private readonly governance = computed(() => governanceLinks(this.site.sections()));
  private readonly about = aboutLinks();

  /**
   * The entries shown as a dropdown (header) / collapsible group (drawer) instead of one link:
   * «الحوكمة» (its sections, licences and the board) and «من نحن» (about, org structure).
   */
  group(slug: string): readonly NavMenuLink[] | null {
    if (slug === 'governance') return this.governance();
    if (slug === 'about') return this.about;
    return null;
  }
}
