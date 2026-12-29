import { Component, OnInit, inject } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { NEWS_DATA } from '../../models/news.data';
import { NewsItem, NEWS_PLACEHOLDER_IMAGE } from '../../models/news.model';
import { TelegramNewsService } from '../../core/telegram-news.service';
import { LanguageService } from '../../core/language.service';
import { pickLang, hasLang, markImageBroken } from '../../core/news-lang.util';
import { pickTopicImage, trackVerifiedImages } from '../../core/news-topic.util';

import { TranslateModule } from '@ngx-translate/core';
import { RouterModule } from '@angular/router';

const PAGE_SIZE = 8;

@Component({
    selector: 'app-news',
    imports: [TranslateModule, RouterModule, NgTemplateOutlet],
    templateUrl: './news.component.html',
    styleUrl: './news.component.scss'
})
export class NewsComponent implements OnInit {
  isVisible = false;
  /**
   * Пусто, пока не пришли настоящие новости — раньше здесь сразу стоял NEWS_DATA
   * (старые локальные образцы с фото), из-за чего при загрузке на долю секунды
   * показывались не те новости, а затем список резко менялся на актуальный.
   */
  news: NewsItem[] = [];
  loading = true;
  readonly pickLang = pickLang;
  readonly onImageError = markImageBroken;

  companyLimit = PAGE_SIZE;
  industryLimit = PAGE_SIZE;

  private readonly telegramNews = inject(TelegramNewsService);
  private readonly language = inject(LanguageService);
  private readonly verifiedImages = new Set<NewsItem['id']>();

  get currentLang(): string {
    return this.language.current;
  }

  thumbSrc(n: NewsItem): string {
    const unverified = n.image !== NEWS_PLACEHOLDER_IMAGE && !this.verifiedImages.has(n.id);
    return pickTopicImage(n, unverified);
  }

  /** Посты без текста на текущем языке (например, kz-only из Telegram) не показываем вовсе. */
  get visibleNews(): NewsItem[] {
    return this.news.filter(n => hasLang(n.title, this.currentLang));
  }

  /** Свои новости — ручные (wp-admin) и старые из NEWS_DATA, без пометки source: 'telegram'. */
  get companyNews(): NewsItem[] {
    return this.visibleNews.filter(n => n.source !== 'telegram');
  }

  /** Автопостинг из Telegram-канала министерства. */
  get industryNews(): NewsItem[] {
    return this.visibleNews.filter(n => n.source === 'telegram');
  }

  get visibleCompanyNews(): NewsItem[] {
    return this.companyNews.slice(0, this.companyLimit);
  }

  get visibleIndustryNews(): NewsItem[] {
    return this.industryNews.slice(0, this.industryLimit);
  }

  showMoreCompany(): void {
    this.companyLimit += PAGE_SIZE;
  }

  showMoreIndustry(): void {
    this.industryLimit += PAGE_SIZE;
  }

  ngOnInit() {
    // Уже скачанное (например, на главной) показываем сразу и обновляем после ответа CMS.
    if (this.telegramNews.lastNews?.length) {
      this.show(this.telegramNews.lastNews);
    }
    this.telegramNews.getNews().subscribe(remote => {
      // пусто — CMS недоступна: не убираем то, что уже на экране
      if (remote.length || this.loading) {
        this.show(remote);
      }
    });

    setTimeout(() => {
      this.isVisible = true;
    }, 50);
  }

  private show(remote: NewsItem[]): void {
    this.news = [...NEWS_DATA.map(n => ({ ...n })), ...remote].sort((a, b) => b.date.localeCompare(a.date));
    this.loading = false;
    trackVerifiedImages(this.news, this.verifiedImages);
  }
}
