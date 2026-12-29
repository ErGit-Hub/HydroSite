import { Component, OnInit, inject } from '@angular/core';
import { NEWS_DATA } from '../../models/news.data';
import { NewsItem } from '../../models/news.model';
import { arrangeHomeTiles } from '../../core/home-tiles.util';
import { homeFeed, loadHomeNews, saveHomeNews } from '../../core/home-news.cache';
import { TelegramNewsService } from '../../core/telegram-news.service';
import { LanguageService } from '../../core/language.service';
import { pickLang, markImageBroken } from '../../core/news-lang.util';
import { pickTopicImage } from '../../core/news-topic.util';

import { TranslateModule } from '@ngx-translate/core';
import { RouterModule } from '@angular/router';

const byDateDesc = (news: NewsItem[]) => news.sort((a, b) => b.date.localeCompare(a.date));
const localNews = () => byDateDesc(NEWS_DATA.map(n => ({ ...n })));

@Component({
    selector: 'app-news-preview',
    imports: [TranslateModule, RouterModule],
    templateUrl: './news-preview.component.html',
    styleUrl: './news-preview.component.scss'
})
export class NewsPreviewComponent implements OnInit {
  private readonly cached = loadHomeNews();
  /**
   * Сразу показываем прошлый вид главной из браузера, а при первом заходе — новости из
   * самого сайта; когда ответит CMS, блок обновляется.
   */
  private news: NewsItem[] = this.cached ?? localNews();
  /** Первый заход: список справа ждёт CMS, чтобы не мелькать старыми записями. */
  private feedPending = !this.cached;
  readonly pickLang = pickLang;
  readonly onImageError = markImageBroken;

  private readonly telegramNews = inject(TelegramNewsService);
  private readonly language = inject(LanguageService);

  get currentLang(): string {
    return this.language.current;
  }

  thumbSrc(n: NewsItem): string {
    return pickTopicImage(n, this.currentLang);
  }

  /** Выбранное вручную показываем на любом языке: без перевода pickLang берёт имеющийся текст. */
  get tiles(): (NewsItem | undefined)[] {
    return arrangeHomeTiles(this.news);
  }

  get feed(): NewsItem[] {
    return this.feedPending ? [] : homeFeed(this.news, this.currentLang);
  }

  ngOnInit() {
    this.telegramNews.getNews().subscribe(remote => {
      this.feedPending = false;
      // пусто — CMS недоступна: оставляем то, что уже на экране
      if (!remote.length) {
        return;
      }
      this.news = byDateDesc([...localNews(), ...remote]);
      saveHomeNews(this.news);
    });
  }
}
