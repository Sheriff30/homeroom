import { Component, computed, inject, input, resource } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';

import { FormatsService } from '@/core/formats.service';
import { averageOf, presence } from '@/core/marks';
import { SchoolApi } from '@/core/school.api';
import { LoadFailed } from '@/shared/load-failed';
import { Logo } from '@/shared/logo';
import { Preferences } from '@/shared/preferences';
import { RedMark } from '@/shared/red-mark';
import { AppEmpty, AppSpinner } from '@/ui';

const RECENT = 24;

/** What a family wants to know: how it's going, what's due, and who was there. */
@Component({
  selector: 'app-family',
  imports: [AppEmpty, AppSpinner, LoadFailed, Logo, Preferences, RedMark, TranslocoDirective],
  template: `
    <ng-container *transloco="let t">
      <header class="mx-auto flex w-full max-w-3xl items-center justify-between p-4">
        <app-logo /><app-preferences />
      </header>
      <main class="mx-auto flex w-full max-w-3xl grow flex-col gap-10 px-4 pb-16">
        @if (found.error()) {
          <app-load-failed (again)="found.reload()" />
        } @else if (!found.hasValue()) {
          <app-spinner class="m-auto size-8 text-accent" />
        } @else if (page(); as page) {
          <section class="flex flex-wrap items-center justify-between gap-6 pt-6">
            <div>
              <p class="text-fg-muted">
                <bdi>{{ page.class }}</bdi>, <bdi>{{ page.subject }}</bdi>
              </p>
              <h1 class="font-display text-5xl text-balance text-fg">
                <bdi>{{ page.name }}</bdi>
              </h1>
            </div>
            @if (average() !== null) {
              <div class="text-center">
                <app-red-mark class="text-5xl" [text]="formats.percent(average() ?? 0)" />
                <p class="mt-1 text-sm text-fg-muted">{{ t('gradebook.average') }}</p>
              </div>
            }
          </section>
          <section>
            <h2 class="font-display text-3xl text-fg">{{ t('today.homework') }}</h2>
            <ul class="mt-3 overflow-hidden rounded-lg border border-border exercise-page py-[2.25rem]">
              @for (each of page.homework; track each.id) {
                <li class="grid grid-cols-[3.25rem_1fr] gap-x-3 pe-4 text-fg">
                  <span class="text-center text-xs text-fg-muted">{{ formats.date(each.dueOn, 'day') }}</span><bdi
                    class="break-words"
                    >{{ each.title }}</bdi
                  >
                </li>
              } @empty {
                <li class="ps-[4.25rem] text-fg">{{ t('today.noHomework') }}</li>
              }
            </ul>
          </section>
          <section>
            <h2 class="font-display text-3xl text-fg">{{ t('class.marks') }}</h2>
            <ul class="mt-3 flex flex-col">
              @for (test of page.tests; track test.id) {
                <li class="flex items-baseline gap-4 border-b border-border py-2 text-fg">
                  <bdi class="min-w-0 grow break-words">{{ test.title }}</bdi>
                  <span class="text-sm text-fg-muted">{{ formats.date(test.heldOn, 'day') }}</span>
                  <strong class="w-24 text-end font-display text-2xl font-normal text-accent"
                    ><bdi dir="ltr">{{ formats.number(test.points) }} / {{ test.outOf }}</bdi></strong
                  >
                </li>
              } @empty {
                <li class="text-fg-muted">{{ t('family.noMarks') }}</li>
              }
            </ul>
          </section>
          @if (days().length) {
            <section>
              <h2 class="font-display text-3xl text-fg">
                {{ t('family.there', { share: formats.percent(share() ?? 0) }) }}
              </h2>
              <ol class="mt-3 flex flex-wrap gap-1.5">
                @for (day of days(); track day.day) {
                  <li
                    class="flex size-9 items-center justify-center rounded-md text-sm font-semibold"
                    [class]="
                      day.mark === 'away'
                        ? 'bg-accent text-accent-fg'
                        : day.mark === 'late'
                          ? 'bg-warning-subtle text-warning'
                          : 'bg-success-subtle text-success'
                    "
                    [title]="formats.date(day.day, 'day') + ': ' + t('marks.' + day.mark)"
                  >
                    <span aria-hidden="true">{{ t('marks.short.' + day.mark) }}</span>
                    <span class="sr-only">{{ formats.date(day.day, 'day') }}: {{ t('marks.' + day.mark) }}</span>
                  </li>
                }
              </ol>
            </section>
          }
        } @else {
          <app-empty class="m-auto" [title]="t('family.gone')" [text]="t('family.goneText')" />
        }
      </main>
    </ng-container>
  `,
  host: { class: 'flex min-h-dvh flex-col' },
})
export class Family {
  private readonly api = inject(SchoolApi);
  protected readonly formats = inject(FormatsService);

  /** From the address. */
  readonly token = input.required<string>();
  protected readonly found = resource({
    params: () => this.token(),
    loader: async ({ params }) => ({ page: await this.api.family(params) }),
  });
  protected readonly page = computed(() => (this.found.hasValue() ? this.found.value().page : null));
  protected readonly average = computed(() => averageOf(this.page()?.tests ?? []));
  protected readonly share = computed(() => presence(this.page()?.days ?? []));
  protected readonly days = computed(() => (this.page()?.days ?? []).slice(-RECENT));
}
