import { describe, expect, it } from 'vitest';
import { arrangeHomeTiles } from './home-tiles.util';
import { NewsItem } from '../models/news.model';

const item = (id: number, homeSlot?: number): NewsItem => ({
  id, homeSlot, title: '', preview: '', content: '', fullContent: '', image: '', date: '',
});
const ids = (news: NewsItem[]) => arrangeHomeTiles(news).map(n => n?.id);

describe('arrangeHomeTiles', () => {
  it('новости без номера в плитки не ставит', () => {
    expect(ids([1, 2, 3].map(i => item(i)))).toEqual(Array(5).fill(undefined));
  });

  it('ставит новости с номером на свои места', () => {
    expect(ids([item(1), item(6, 1), item(7, 3)]))
      .toEqual([6, undefined, 7, undefined, undefined]);
  });

  it('из двух на одном месте берёт более новую', () => {
    expect(ids([item(1, 2), item(2, 2)])[1]).toBe(1);
  });
});
