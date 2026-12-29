import { NewsItem } from '../models/news.model';

export const HOME_TILE_COUNT = 5;

/**
 * Раскладывает новости по плиткам коллажа на главной. В плитку попадает только новость
 * с номером места (homeSlot из wp-admin); незанятое место остаётся пустым.
 * `news` — уже отсортированы от новых к старым; при двух на одном месте побеждает более новая.
 */
export function arrangeHomeTiles(news: NewsItem[]): (NewsItem | undefined)[] {
  return Array.from({ length: HOME_TILE_COUNT }, (_, i) => news.find(n => n.homeSlot === i + 1));
}
