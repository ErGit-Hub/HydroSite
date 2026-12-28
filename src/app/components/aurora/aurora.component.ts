import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Декоративное северное сияние: заполняет ближайшего позиционированного родителя. */
@Component({
    selector: 'app-aurora',
    template: `
      <svg class="veil veil-1" viewBox="0 0 1000 300" preserveAspectRatio="none">
        <defs>
          <linearGradient id="auroraGreen" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stop-color="#4dffb0" stop-opacity="0"/>
            <stop offset="18%" stop-color="#5cffb0" stop-opacity="1"/>
            <stop offset="55%" stop-color="#22e0c8" stop-opacity="0.65"/>
            <stop offset="100%" stop-color="#5b7cff" stop-opacity="0"/>
          </linearGradient>
          <linearGradient id="auroraViolet" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stop-color="#3fe0e8" stop-opacity="0"/>
            <stop offset="20%" stop-color="#3fe0e8" stop-opacity="0.95"/>
            <stop offset="60%" stop-color="#8a6bff" stop-opacity="0.7"/>
            <stop offset="100%" stop-color="#b06bff" stop-opacity="0"/>
          </linearGradient>
          <linearGradient id="auroraPink" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stop-color="#7dffc4" stop-opacity="0"/>
            <stop offset="12%" stop-color="#7dffc4" stop-opacity="0.9"/>
            <stop offset="45%" stop-color="#c04dff" stop-opacity="0.55"/>
            <stop offset="100%" stop-color="#ff5fa8" stop-opacity="0"/>
          </linearGradient>
        </defs>
        <path fill="url(#auroraGreen)" d="M0 60 C 150 0, 260 90, 420 40 S 700 0, 1000 50 V210 C 860 150, 760 270, 600 200 S 330 270, 200 190 S 60 230, 0 200 Z"/>
      </svg>
      <svg class="veil veil-2" viewBox="0 0 1000 300" preserveAspectRatio="none">
        <path fill="url(#auroraViolet)" d="M0 30 C 200 80, 340 0, 520 50 S 820 70, 1000 10 V170 C 880 240, 720 140, 560 210 S 300 150, 160 220 S 40 180, 0 190 Z"/>
      </svg>
      <svg class="veil veil-3" viewBox="0 0 1000 300" preserveAspectRatio="none">
        <path fill="url(#auroraPink)" d="M0 20 C 180 0, 300 60, 480 20 S 780 0, 1000 40 V230 C 900 180, 800 270, 660 230 S 420 160, 280 240 S 90 200, 0 250 Z"/>
      </svg>
    `,
    styleUrl: './aurora.component.scss',
    host: { 'aria-hidden': 'true' },
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class AuroraComponent {}
