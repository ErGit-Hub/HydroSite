import { ChangeDetectionStrategy, Component } from '@angular/core';

const FLAKE_COUNT = 48;

const between = (min: number, max: number) => min + Math.random() * (max - min);

/** Декоративный снег: заполняет ближайшего позиционированного родителя, клики пропускает. */
@Component({
    selector: 'app-snowfall',
    template: `
      @for (f of flakes; track $index) {
        <span class="lane" [style.left.%]="f.left" [style.animation-duration.s]="f.fall" [style.animation-delay.s]="f.delay">
          <span class="flake" [style.width.px]="f.size" [style.height.px]="f.size" [style.opacity]="f.opacity"
            [style.animation-duration.s]="f.sway" [style.animation-delay.s]="f.delay"></span>
        </span>
      }
    `,
    styleUrl: './snowfall.component.scss',
    host: { 'aria-hidden': 'true' },
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class SnowfallComponent {
  readonly flakes = Array.from({ length: FLAKE_COUNT }, () => {
    // крупные снежинки «ближе»: падают быстрее и видны ярче
    const depth = Math.random();
    const fall = 18 - depth * 8 + between(-1, 1);
    return {
      left: between(0, 100),
      size: 2 + depth * 4,
      opacity: 0.35 + depth * 0.45,
      fall,
      sway: between(4, 7),
      // отрицательная задержка — снег уже идёт в момент открытия страницы
      delay: -between(0, fall)
    };
  });
}
