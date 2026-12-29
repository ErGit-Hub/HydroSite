import { NewsItem } from '../models/news.model';
import { arrangeHomeTiles } from './home-tiles.util';
import { hasLang } from './news-lang.util';

export const HOME_FEED_COUNT = 6;
const STORAGE_KEY = 'hydro-site:home-news';

/** Свежие новости на языке `lang` для списка справа — всё, что не стоит в коллаже. */
export function homeFeed(news: NewsItem[], lang: string): NewsItem[] {
  const tiles = arrangeHomeTiles(news);
  return news.filter(n => !tiles.includes(n) && hasLang(n.title, lang)).slice(0, HOME_FEED_COUNT);
}

/** Только то, что видно на главной (на любом из языков), без текстов статей. */
export function pickHomeNews(news: NewsItem[]): NewsItem[] {
  const visible = new Set([...arrangeHomeTiles(news), ...['ru', 'kz', 'en'].flatMap(lang => homeFeed(news, lang))]);
  return news.filter(n => visible.has(n)).map(n => ({ ...n, content: '', fullContent: '' }));
}

/** Прошлый вид главной из браузера посетителя; null — первого захода или хранилище недоступно. */
export function loadHomeNews(): NewsItem[] | null {
  try {
    const news = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    return Array.isArray(news) ? news : null;
  } catch {
    return null;
  }
}

export function saveHomeNews(news: NewsItem[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(pickHomeNews(news)));
  } catch {
    // приватный режим или переполненное хранилище — работаем без кеша
  }
}
