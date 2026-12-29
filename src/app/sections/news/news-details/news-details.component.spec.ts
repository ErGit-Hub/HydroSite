import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';

import { NewsDetailsComponent  } from './news-details.component';
import { TelegramNewsService } from '../../../core/telegram-news.service';

describe('NewsDetailsComponent', () => {
  let component: NewsDetailsComponent;
  let fixture: ComponentFixture<NewsDetailsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NewsDetailsComponent],
      // без параметра `:id` компонент считает новость ненайденной и уходит на /404
      providers: [
        provideTranslateService(), provideRouter([{ path: '404', children: [] }]),
        // без заглушки тест ходит в настоящую CMS и зависит от сети
        { provide: TelegramNewsService, useValue: { getNewsItem: () => of(undefined) } }
      ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(NewsDetailsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('уводит на 404, если новости с таким id нет', async () => {
    await fixture.whenStable();

    expect(component.newsItem).toBeUndefined();
    expect(TestBed.inject(Router).url).toBe('/404');
  });
});
