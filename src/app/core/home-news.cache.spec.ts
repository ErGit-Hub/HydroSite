import { afterEach, describe, expect, it } from 'vitest';
import { loadHomeNews, pickHomeNews, saveHomeNews } from './home-news.cache';
import { NewsItem } from '../models/news.model';

const item = (id: number, homeSlot?: number): NewsItem => ({
  id, homeSlot, title: 'т', preview: '', content: 'текст', fullContent: 'текст', image: '', date: '',
});

describe('кеш главной', () => {
  afterEach(() => localStorage.clear());

  it('хранит только видимое на главной и без текстов статей', () => {
    const news = [1, 2, 3, 4, 5, 6, 7, 8].map(i => item(i)).concat(item(9, 1));
    const picked = pickHomeNews(news);
    expect(picked.map(n => n.id)).toEqual([1, 2, 3, 4, 5, 6, 9]);
    expect(picked.every(n => !n.content && !n.fullContent)).toBe(true);
  });

  it('отдаёт сохранённое, а при пустом или испорченном хранилище — null', () => {
    expect(loadHomeNews()).toBeNull();
    saveHomeNews([item(1)]);
    expect(loadHomeNews()?.map(n => n.id)).toEqual([1]);
    localStorage.setItem('hydro-site:home-news', '{');
    expect(loadHomeNews()).toBeNull();
  });
});
