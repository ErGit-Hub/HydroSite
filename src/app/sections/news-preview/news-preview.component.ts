import { Component, OnInit, inject } from '@angular/core';
import { NEWS_DATA } from '../../models/news.data';
import { NewsItem, NEWS_PLACEHOLDER_IMAGE } from '../../models/news.model';
import { arrangeHomeTiles, HOME_TILE_COUNT } from '../../core/home-tiles.util';
import { TelegramNewsService } from '../../core/telegram-news.service';
import { LanguageService } from '../../core/language.service';
import { pickLang, hasLang, markImageBroken } from '../../core/news-lang.util';
import { pickTopicImage, trackVerifiedImages } from '../../core/news-topic.util';

import { TranslateModule } from '@ngx-translate/core';
import { RouterModule } from '@angular/router';

const FEED_COUNT = 6;

@Component({
    selector: 'app-news-preview',
    imports: [TranslateModule, RouterModule],
    templateUrl: './news-preview.component.html',
    styleUrl: './news-preview.component.scss'
})
export class NewsPreviewComponent implements OnInit {
  /**
   * Пусто, пока не пришли настоящие новости — раньше здесь сразу стоял NEWS_DATA
   * (старые локальные образцы с фото), из-за чего при загрузке на долю секунды
   * показывались не те новости, а затем список резко менялся на актуальный.
   */
  private news: NewsItem[] = [];
  loading = true;
  readonly skeletonTiles = Array.from({ length: HOME_TILE_COUNT }, (_, i) => i);
  readonly pickLang = pickLang;
  readonly onImageError = markImageBroken;

  private readonly telegramNews = inject(TelegramNewsService);
  private readonly language = inject(LanguageService);
  private readonly verifiedImages = new Set<NewsItem['id']>();

  get currentLang(): string {
    return this.language.current;
  }

  thumbSrc(n: NewsItem): string {
    const unverified = n.image !== NEWS_PLACEHOLDER_IMAGE && !this.verifiedImages.has(n.id);
    return pickTopicImage(n, this.currentLang, unverified);
  }

  /** Выбранное вручную показываем на любом языке: без перевода pickLang берёт имеющийся текст. */
  get tiles(): (NewsItem | undefined)[] {
    return arrangeHomeTiles(this.news);
  }

  /** Список справа: свежие новости на текущем языке по дате, кроме стоящих в коллаже. */
  get feed(): NewsItem[] {
    const tiles = this.tiles;
    return this.news
      .filter(n => !tiles.includes(n) && hasLang(n.title, this.currentLang))
      .slice(0, FEED_COUNT);
  }

  ngOnInit() {
    this.telegramNews.getNews().subscribe(remote => {
      this.news = [...NEWS_DATA.map(n => ({ ...n })), ...remote].sort((a, b) => b.date.localeCompare(a.date));
      this.loading = false;
      trackVerifiedImages(this.news, this.verifiedImages);
    });
  }
}
