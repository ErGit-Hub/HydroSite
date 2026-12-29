import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, forkJoin, map, of, switchMap, tap } from 'rxjs';

import { decodeEntities, stripEmoji, stripTags } from './text.util';
import { applyTranslations, ManualTranslations } from './news-translations.util';
import { LocalizedText, NewsItem, NEWS_PLACEHOLDER_IMAGE } from '../models/news.model';

// 100 — максимум, который WP REST API отдаёт за один запрос (per_page выше игнорируется/режется);
// постов больше 100 — дальше страницы забираются через X-WP-TotalPages, см. fetchPage().
const CMS_URL = 'https://cms.hydrogeo.kz/?rest_route=/wp/v2/posts';
const CMS_POSTS_URL = `${CMS_URL}&_embed&per_page=100`;

/** Мультиязычные варианты полей поста — пишет только `fetch-telegram-news.mjs`, см. scripts/fetch-telegram-news.mjs. */
interface NewsI18n {
  title: LocalizedText;
  preview: LocalizedText;
  content: LocalizedText;
  fullContent: LocalizedText;
  image?: string;
}

interface WpMedia {
  source_url: string;
  media_details?: { sizes?: Record<string, { source_url: string }> };
}

interface WpPost {
  id: number;
  date: string;
  title: { rendered: string };
  excerpt: { rendered: string };
  content: { rendered: string };
  meta?: ManualTranslations & { hg_i18n?: string; hg_home_slot?: number };
  _embedded?: {
    'wp:featuredmedia'?: WpMedia[];
  };
}

function stripEmojiLocalized(value: LocalizedText): LocalizedText {
  if (typeof value === 'string') {
    return stripEmoji(value).trim();
  }
  return Object.fromEntries(
    Object.entries(value).map(([lang, text]) => [lang, stripEmoji(text).trim()]),
  ) as LocalizedText;
}

function parseI18n(raw: string | undefined): NewsI18n | null {
  if (!raw) {
    return null;
  }
  try {
    return JSON.parse(raw) as NewsI18n;
  } catch {
    return null;
  }
}

/** Пост из Telegram-канала министерства, где явно упоминается сама Казгидрогеология — считаем своей новостью. */
function mentionsCompany(post: WpPost): boolean {
  const haystack = `${post.meta?.hg_i18n ?? ''} ${post.title.rendered} ${post.excerpt.rendered}`.toLowerCase();
  return haystack.includes('казгидрогеология') || haystack.includes('қазгидрогеология');
}

/** Уменьшенная копия, которую WordPress делает при загрузке; оригинал — только если копий нет. */
export function pickMediaUrl(media: WpMedia | undefined): string | undefined {
  const sizes = media?.media_details?.sizes;
  return (sizes?.['1536x1536'] ?? sizes?.['large'])?.source_url ?? media?.source_url;
}

export function mapPost(post: WpPost): NewsItem {
  const i18n = parseI18n(post.meta?.hg_i18n);
  const preview = i18n ? i18n.preview : stripTags(post.excerpt.rendered);
  const item: NewsItem = {
    id: post.id,
    title: i18n ? i18n.title : decodeEntities(post.title.rendered),
    preview,
    content: i18n ? i18n.content : preview,
    fullContent: i18n ? i18n.fullContent : post.content.rendered,
    image:
      i18n?.image ??
      pickMediaUrl(post._embedded?.['wp:featuredmedia']?.[0]) ??
      NEWS_PLACEHOLDER_IMAGE,
    date: post.date.slice(0, 10),
    homeSlot: post.meta?.hg_home_slot || undefined,
    // hg_i18n пишет только автоматика из Telegram (см. scripts/fetch-telegram-news.mjs) —
    // посты без него написаны вручную в wp-admin (или взяты из старого NEWS_DATA).
    // Пост из Telegram, где упоминается сама Казгидрогеология, тоже считаем своим.
    source: !i18n || mentionsCompany(post) ? 'local' : 'telegram',
  };
  // эмодзи убираем после переводов, чтобы и во введённом вручную их не осталось
  const translated = applyTranslations(item, post.meta);
  return {
    ...translated,
    title: stripEmojiLocalized(translated.title),
    preview: stripEmojiLocalized(translated.preview),
    content: stripEmojiLocalized(translated.content),
    fullContent: stripEmojiLocalized(translated.fullContent),
  };
}

/**
 * Новости отдаёт headless WordPress (cms.hydrogeo.kz) через публичный REST API.
 * `/wp-json/...` на этом хостинге не работает (нет nginx rewrite для permalinks),
 * поэтому используется запасной путь `?rest_route=`.
 */
@Injectable({ providedIn: 'root' })
export class TelegramNewsService {
  private readonly http = inject(HttpClient);
  private loaded: NewsItem[] = [];

  /** Что уже скачано в этом посещении — чтобы переходы между страницами не ждали CMS. */
  get lastNews(): NewsItem[] {
    return this.loaded;
  }

  /** Одна новость CMS: из уже скачанных, а при прямом заходе — одним коротким запросом. */
  getNewsItem(id: string): Observable<NewsItem | undefined> {
    const known = this.loaded.find(n => String(n.id) === id);
    if (known) {
      return of(known);
    }
    if (!/^\d+$/.test(id)) {
      return of(undefined);
    }
    return this.http.get<WpPost>(`${CMS_URL}/${id}&_embed&t=${Date.now()}`).pipe(
      map(mapPost),
      catchError(() => of(undefined)),
    );
  }

  getNews(): Observable<NewsItem[]> {
    return this.fetchPage(1).pipe(
      switchMap(({ posts, totalPages }) => {
        if (totalPages <= 1) {
          return of(posts);
        }
        const restPages = Array.from({ length: totalPages - 1 }, (_, i) => i + 2).map(page =>
          this.fetchPage(page).pipe(map(r => r.posts)),
        );
        return forkJoin(restPages).pipe(map(pages => posts.concat(...pages)));
      }),
      map(posts => posts.map(mapPost)),
      tap(news => (this.loaded = news)),
      catchError(() => of([])),
    );
  }

  private fetchPage(page: number): Observable<{ posts: WpPost[]; totalPages: number }> {
    return this.http
      .get<WpPost[]>(`${CMS_POSTS_URL}&page=${page}&t=${Date.now()}`, { observe: 'response' })
      .pipe(
        map(res => ({
          posts: res.body ?? [],
          totalPages: Number(res.headers.get('X-WP-TotalPages') ?? 1),
        })),
      );
  }
}
