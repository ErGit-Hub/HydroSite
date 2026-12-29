import { describe, expect, it } from 'vitest';
import { mapPost, pickMediaUrl } from './telegram-news.service';

describe('pickMediaUrl', () => {
  const media = (sizes: Record<string, { source_url: string }>) => ({ source_url: 'full', media_details: { sizes } });

  it('берёт уменьшенную копию, а без копий — оригинал', () => {
    expect(pickMediaUrl(media({ large: { source_url: 'l' }, '1536x1536': { source_url: 'xl' } }))).toBe('xl');
    expect(pickMediaUrl(media({ large: { source_url: 'l' } }))).toBe('l');
    expect(pickMediaUrl(media({}))).toBe('full');
    expect(pickMediaUrl(undefined)).toBeUndefined();
  });
});

describe('mapPost', () => {
  it('убирает эмодзи и из введённых вручную переводов', () => {
    const news = mapPost({
      id: 1, date: '2026-12-29T00:00:00',
      title: { rendered: 'Вода \u{1F4A6}' }, excerpt: { rendered: '' }, content: { rendered: '' },
      meta: { hg_title_kz: '\u{1F4A6} Су', hg_text_kz: 'Мәтін \u{1F4A7}' },
    });
    expect(news.title).toEqual({ ru: 'Вода', kz: 'Су', en: 'Вода' });
    expect(JSON.stringify(news.fullContent)).not.toMatch(/\p{Extended_Pictographic}/u);
  });
});
