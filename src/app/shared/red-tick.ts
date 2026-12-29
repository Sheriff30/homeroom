import { Component, input } from '@angular/core';

/** A tick or a cross, as the red pen draws it. */
@Component({
  selector: 'app-red-tick',
  template: `
    <svg viewBox="0 0 48 40" aria-hidden="true" class="size-full overflow-visible">
      @if (isRight()) {
        <path pathLength="1" d="M5 22c4 3 8 8 10 13C20 22 30 9 44 4" class="pen" />
      } @else {
        <path pathLength="1" d="M8 6c9 8 20 18 31 28" class="pen" />
        <path pathLength="1" d="M38 5C28 13 16 25 9 35" class="pen [animation-delay:250ms]" />
      }
    </svg>
  `,
  host: { class: 'block' },
})
export class RedTick {
  readonly isRight = input.required<boolean>();
}
