import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { describe, expect, it } from 'vitest';
import { TelegramNewsService } from './telegram-news.service';

const post = { id: 7, date: '2026-12-29T00:00:00', title: { rendered: 'Т' }, excerpt: { rendered: '' }, content: { rendered: '' } };

describe('TelegramNewsService.getNewsItem', () => {
  const setup = () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    return { service: TestBed.inject(TelegramNewsService), http: TestBed.inject(HttpTestingController) };
  };

  it('запрашивает только одну новость, а уже скачанную не запрашивает', () => {
    const { service, http } = setup();
    let title: unknown;
    service.getNewsItem('7').subscribe(n => (title = n?.title));
    http.expectOne(r => r.url.includes('/wp/v2/posts/7&')).flush(post);
    expect(title).toBe('Т');

    service.getNews().subscribe();
    http.expectOne(r => r.url.includes('per_page=100')).flush([post]);
    service.getNewsItem('7').subscribe();
    http.verify();
  });

  it('на чужой id отвечает пусто', () => {
    const { service, http } = setup();
    let result: unknown = 'не вызван';
    service.getNewsItem('abc').subscribe(n => (result = n));
    expect(result).toBeUndefined();
    http.verify();
  });
});
