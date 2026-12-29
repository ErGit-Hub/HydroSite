import { describe, expect, it } from 'vitest';
import { applyTranslations } from './news-translations.util';
import { NewsItem } from '../models/news.model';

const item: NewsItem = {
  id: 1, title: 'Заголовок', preview: 'Анонс', content: 'Анонс', fullContent: '<p>Текст</p>', image: '', date: '',
};

describe('applyTranslations', () => {
  it('без переводов ничего не меняет', () => {
    expect(applyTranslations(item, { hg_title_kz: ' ' })).toBe(item);
  });

  it('перевод без заголовка не прячет новость, у которой этого языка не было', () => {
    const telegram = { ...item, title: { ru: 'Заголовок' }, fullContent: { ru: '<p>Текст</p>' } };
    const result = applyTranslations(telegram, { hg_text_kz: '<p>Мәтін</p>' });
    expect(result.title).toEqual({ ru: 'Заголовок', kz: 'Заголовок' });
    expect(result.fullContent).toEqual({ ru: '<p>Текст</p>', kz: '<p>Мәтін</p>' });
  });

  it('незаполненный язык получает русский текст, а разметка перевода сохраняется', () => {
    const html = '<p>Бір <a href="/a%20b.pdf">файл</a></p><p><img src="f.jpg"></p>';
    const result = applyTranslations(item, { hg_title_kz: 'pH &lt; 7', hg_text_kz: html });
    expect(result.title).toEqual({ ru: 'Заголовок', kz: 'pH < 7', en: 'Заголовок' });
    expect(result.fullContent).toEqual({ ru: '<p>Текст</p>', kz: html, en: '<p>Текст</p>' });
    expect(result.preview).toMatchObject({ kz: 'Бір файл' });
  });

  it('длинный анонс обрезает по слову', () => {
    const result = applyTranslations(item, { hg_text_kz: `<p>${'сөз '.repeat(100)}</p>` });
    expect((result.preview as { kz: string }).kz).toMatch(/^(сөз ){73,74}сөз…$/);
  });

  it('пустой русский заголовок не подставляется вместо казахского', () => {
    const result = applyTranslations({ ...item, title: '', preview: { ru: '' } }, { hg_title_kz: 'Тақырып' });
    expect(result.title).toEqual({ kz: 'Тақырып' });
    expect(result.preview).toEqual({});
  });
});
