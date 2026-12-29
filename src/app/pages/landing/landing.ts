import { Component, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';

import { Logo } from '@/shared/logo';
import { MadeBy } from '@/shared/made-by';
import { Preferences } from '@/shared/preferences';
import { RedMark } from '@/shared/red-mark';
import { RedTick } from '@/shared/red-tick';
import { AppButton } from '@/ui';

/** Small enough for anyone, and one that catches many. */
const SUMS = [
  { sum: '7 × 8', answers: [54, 56, 63], right: 56 },
  { sum: '12 + 3 × 4', answers: [60, 24, 48], right: 24 },
  { sum: '½ + ¼', answers: ['¾', '⅔', '⅙'], right: '¾' },
  { sum: '100 − 37', answers: [73, 67, 63], right: 63 },
];

@Component({
  selector: 'app-landing',
  imports: [AppButton, Logo, MadeBy, Preferences, RedMark, RedTick, RouterLink, TranslocoDirective],
  templateUrl: './landing.html',
  host: { class: 'flex min-h-dvh flex-col overflow-x-clip' },
})
export class Landing {
  protected readonly sums = SUMS;
  protected readonly parts = ['register', 'marks', 'family'] as const;
  /** What the visitor answered, by question. */
  protected readonly given = signal<Record<number, string | number>>({});
  protected readonly isDone = computed(() => Object.keys(this.given()).length === SUMS.length);
  protected readonly mark = computed(() => SUMS.filter(({ right }, index) => this.given()[index] === right).length);

  /** In pen: the first answer stays. */
  protected handleAnswer(index: number, answer: string | number): void {
    this.given.update((given) => (index in given ? given : { ...given, [index]: answer }));
  }
}
