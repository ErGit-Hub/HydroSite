
import { AfterViewInit, Component } from '@angular/core';
import { RouterModule } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';

import { AuroraComponent } from '../../components/aurora/aurora.component';
import { SnowfallComponent } from '../../components/snowfall/snowfall.component';
import { isFestiveSeason } from '../../core/site-flags';

@Component({
    selector: 'app-hero',
    imports: [TranslateModule, RouterModule, AuroraComponent, SnowfallComponent],
    templateUrl: './hero.component.html',
    styleUrls: ['./hero.component.scss', './hero-festive.scss']
})
export class HeroComponent  implements AfterViewInit {

  tiltX = 0;
  tiltY = 0;

  readonly festive = isFestiveSeason();
  readonly lightColors = ['#ffc94d', '#ff6b5e', '#5fe39a', '#6fb8ff'];

  /** Огоньки на карте — [x, y] в координатах SVG, стоят на областных центрах. */
  readonly lights = [
    [495, 114], [585, 350], [421, 394], [512, 175], [203, 167], [490, 355],
    [594, 65], [695, 164], [660, 138], [332, 50], [366, 324], [96, 135],
    [441, 22], [105, 246], [97, 349], [464, 67], [610, 325], [401, 369]
  ];

  /** Лёгкий 3D-наклон карты вслед за курсором — только на десктопе (тачу mousemove не шлёт). */
  onHeroMouseMove(event: MouseEvent, hero: HTMLElement) {
    const rect = hero.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width - 0.5;
    const py = (event.clientY - rect.top) / rect.height - 0.5;
    this.tiltY = px * 14;
    this.tiltX = -py * 9;
  }

  onHeroMouseLeave() {
    this.tiltX = 0;
    this.tiltY = 0;
  }

  ngAfterViewInit() {
    const el = document.querySelector('.hero');
    if (el) {
      el.classList.remove('fade-in');

      // принудительный reflow
      void (el as HTMLElement).offsetWidth;

      el.classList.add('fade-in');
    }
  }
}
