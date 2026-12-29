import { Component, input } from '@angular/core';

/** A mark at the top of a page, with the ring the pen puts around it. */
@Component({
  selector: 'app-red-mark',
  template: `
    <svg
      viewBox="0 0 120 80"
      preserveAspectRatio="none"
      aria-hidden="true"
      class="absolute inset-0 size-full overflow-visible"
    >
      <path
        pathLength="1"
        d="M96 14C70-2 18 4 8 34c-9 28 30 42 62 38 32-3 50-24 42-46C105 8 70 4 46 10"
        class="pen"
        vector-effect="non-scaling-stroke"
        style="animation-duration: 800ms"
      />
    </svg>
    <span class="relative font-display text-accent">{{ text() }}</span>
  `,
  host: { class: 'relative inline-flex items-center justify-center px-7 py-3 -rotate-3' },
})
export class RedMark {
  readonly text = input.required<string>();
}
