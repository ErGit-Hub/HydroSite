import { LocalizedText, NewsItem } from '../models/news.model';
import { decodeEntities, stripEmoji, stripTags } from './text.util';

/** Поля плагина hg-news-lang.php: казахский и английский варианты, введённые в wp-admin. */
export interface ManualTranslations {
  hg_title_kz?: string;
  hg_text_kz?: string;
  hg_title_en?: string;
  hg_text_en?: string;
}

const PREVIEW_LENGTH = 300;

/** Анонс из HTML перевода: без разметки, длинный обрезается по границе слова. */
function toPreview(html: string): string {
  const text = stripTags(html);
  if (text.length <= PREVIEW_LENGTH) {
    return text;
  }
  const cut = text.slice(0, PREVIEW_LENGTH + 1);
  const space = cut.lastIndexOf(' ');
  return `${cut.slice(0, space > 0 ? space : PREVIEW_LENGTH).trimEnd()}…`;
}

/**
 * Накладывает введённые вручную переводы. Заголовок — обычный текст (WordPress отдаёт его
 * с HTML-сущностями), текст статьи — готовый HTML из визуального редактора. Основные поля
 * записи — русские: если они пришли одной строкой, для незаполненного языка остаётся русский.
 */
export function applyTranslations(item: NewsItem, meta: ManualTranslations | undefined): NewsItem {
  const clean = (value: string | undefined) => stripEmoji(value ?? '').trim();
  const titles = { kz: clean(decodeEntities(meta?.hg_title_kz ?? '')), en: clean(decodeEntities(meta?.hg_title_en ?? '')) };
  const texts = { kz: clean(meta?.hg_text_kz), en: clean(meta?.hg_text_en) };
  if (!titles.kz && !titles.en && !texts.kz && !texts.en) {
    return item;
  }

  // Язык, где заполнено хоть одно поле, должен получить все: иначе новость с одним
  // лишь текстом перевода не покажется (на сайте наличие новости определяется по заголовку).
  // Пустые значения в карту не кладём — тогда pickLang возьмёт текст на другом языке.
  const merge = (base: LocalizedText, kz: string, en: string): LocalizedText => {
    const map = typeof base === 'string' ? { ru: base, kz: base, en: base } : { ...base };
    for (const [lang, value] of [['kz', kz], ['en', en]] as const) {
      if (value) {
        map[lang] = value;
      } else if (titles[lang] || texts[lang]) {
        map[lang] ||= map.ru || map.kz || map.en;
      }
    }
    for (const lang of ['ru', 'kz', 'en'] as const) {
      if (!map[lang]) delete map[lang];
    }
    return map;
  };
  const previews = { kz: toPreview(texts.kz), en: toPreview(texts.en) };

  return {
    ...item,
    title: merge(item.title, titles.kz, titles.en),
    preview: merge(item.preview, previews.kz, previews.en),
    content: merge(item.content, previews.kz, previews.en),
    fullContent: merge(item.fullContent, texts.kz, texts.en),
  };
}
