import { Component, computed, inject, resource } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { LucideArrowRight } from '@lucide/angular';

import { FormatsService } from '@/core/formats.service';
import { addDays, lessonsOn, toDay, weekdayOf } from '@/core/marks';
import { SchoolApi } from '@/core/school.api';
import { LoadFailed } from '@/shared/load-failed';
import { AppButton, AppSkeleton } from '@/ui';

const WEEKS = 4;
/** Away more than one day in seven is worth a call home. */
const OFTEN = 1 / 7;

@Component({
  selector: 'app-today',
  imports: [AppButton, AppSkeleton, LoadFailed, LucideArrowRight, RouterLink, TranslocoDirective],
  template: `
    <div *transloco="let t" class="flex flex-col gap-10">
      <h1 class="font-display text-5xl text-fg">{{ formats.date(now, 'weekday') }}, {{ formats.date(now, 'day') }}</h1>
      @if (found.error()) {
        <app-load-failed (again)="found.reload()" />
      } @else if (!found.hasValue()) {
        <app-skeleton class="h-96 rounded-lg" />
      } @else {
        <section>
          <h2 class="sr-only">{{ t('today.lessons') }}</h2>
          <ol class="overflow-hidden rounded-lg border border-border exercise-page py-[2.25rem]">
            @for (lesson of lessons(); track lesson.id) {
              <li class="grid h-9 grid-cols-[3.25rem_1fr] items-center gap-x-4">
                <span class="text-center text-sm text-fg-muted tabular-nums" [class.font-bold]="isNow(lesson)">{{
                  lesson.starts
                }}</span>
                <a
                  [routerLink]="['/app/classes', lesson.class.id]"
                  class="flex h-9 min-w-0 items-center gap-3 pe-4 focus-ring hover:bg-hover"
                  [class]="lesson.ends < clock ? 'text-fg-muted' : 'text-fg'"
                >
                  <strong class="font-display text-3xl leading-none font-normal"
                    ><bdi>{{ lesson.class.name }}</bdi></strong
                  >
                  <bdi class="truncate">{{ lesson.class.subject }}</bdi>
                  @if (lesson.room) {
                    <span class="text-sm whitespace-nowrap text-fg-muted">{{
                      t('today.room', { room: lesson.room })
                    }}</span>
                  }
                  <svg
                    lucideArrowRight
                    aria-hidden="true"
                    class="ms-auto size-4 shrink-0 self-center rtl:-scale-x-100"
                  ></svg>
                </a>
              </li>
            } @empty {
              <li class="ps-[4.25rem] font-display text-2xl text-fg">
                {{ t(found.value().classes.length ? 'today.free' : 'today.noClasses') }}
              </li>
            }
          </ol>
          @if (!found.value().classes.length) {
            <a appButton size="lg" routerLink="/app/classes" class="mt-4">{{ t('classes.add') }}</a>
          }
        </section>
        <div class="grid gap-10 md:grid-cols-2">
          <section>
            <h2 class="font-display text-3xl text-fg">{{ t('today.homework') }}</h2>
            <ul class="mt-3 flex flex-col">
              @for (each of found.value().homework; track each.id) {
                <li class="border-b border-border py-2.5">
                  <a
                    [routerLink]="['/app/classes', each.class.id]"
                    [queryParams]="{ tab: 'homework' }"
                    class="flex items-baseline gap-3 rounded-sm focus-ring hover:underline"
                  >
                    <span class="w-8 font-semibold text-fg"
                      ><bdi>{{ each.class.name }}</bdi></span
                    >
                    <bdi class="min-w-0 grow break-words text-fg">{{ each.title }}</bdi>
                    <span class="text-sm whitespace-nowrap text-fg-muted">{{
                      formats.date(each.dueOn, 'weekday')
                    }}</span>
                  </a>
                </li>
              } @empty {
                <li class="text-fg-muted">{{ t('today.noHomework') }}</li>
              }
            </ul>
          </section>
          <section>
            <h2 class="font-display text-3xl text-fg">{{ t('today.away') }}</h2>
            <ul class="mt-3 flex flex-col">
              @for (each of often(); track each.id) {
                <li class="flex items-baseline justify-between gap-3 border-b border-border py-2.5 text-fg">
                  <span
                    ><bdi>{{ each.name }}</bdi
                    ><span class="ms-2 text-sm text-fg-muted"
                      ><bdi>{{ each.class.name }}</bdi></span
                    ></span
                  >
                  <span class="text-sm font-semibold whitespace-nowrap text-accent">{{
                    t('today.awayFor', { count: each.away })
                  }}</span>
                </li>
              } @empty {
                <li class="text-fg-muted">{{ t('today.nobodyAway') }}</li>
              }
            </ul>
          </section>
        </div>
      }
    </div>
  `,
})
export class Today {
  private readonly api = inject(SchoolApi);
  protected readonly formats = inject(FormatsService);
  protected readonly now = new Date();
  protected readonly clock = `${String(this.now.getHours()).padStart(2, '0')}:${String(this.now.getMinutes()).padStart(2, '0')}`;

  protected readonly found = resource({
    loader: async () => {
      const today = toDay(this.now);
      const [classes, homework, absences] = await Promise.all([
        this.api.classes(),
        this.api.homeworkDue(today),
        this.api.absences(addDays(today, -7 * WEEKS)),
      ]);
      return { classes, homework, absences };
    },
  });
  protected readonly lessons = computed(() =>
    this.found.hasValue() ? lessonsOn(this.found.value().classes, weekdayOf(this.now)) : [],
  );
  protected readonly often = computed(() =>
    (this.found.hasValue() ? this.found.value().absences : [])
      .filter(({ away, days }) => away > 1 && away / days > OFTEN)
      .sort((a, b) => b.away / b.days - a.away / a.days)
      .slice(0, 6),
  );

  protected isNow({ starts, ends }: { starts: string; ends: string }): boolean {
    return starts <= this.clock && this.clock < ends;
  }
}
