import { describe, expect, it } from 'vitest';
import { pickMediaUrl } from './telegram-news.service';

describe('pickMediaUrl', () => {
  const media = (sizes: Record<string, { source_url: string }>) => ({ source_url: 'full', media_details: { sizes } });

  it('берёт уменьшенную копию, а без копий — оригинал', () => {
    expect(pickMediaUrl(media({ large: { source_url: 'l' }, '1536x1536': { source_url: 'xl' } }))).toBe('xl');
    expect(pickMediaUrl(media({ large: { source_url: 'l' } }))).toBe('l');
    expect(pickMediaUrl(media({}))).toBe('full');
    expect(pickMediaUrl(undefined)).toBeUndefined();
  });
});
