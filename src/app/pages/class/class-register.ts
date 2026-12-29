import { Component, computed, inject, input, linkedSignal, resource, signal } from '@angular/core';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { LucideChevronLeft, LucideChevronRight } from '@lucide/angular';

import { injectChange } from '@/core/change';
import { FormatsService } from '@/core/formats.service';
import { addDays, toDay } from '@/core/marks';
import { type Mark, MARKS, SchoolApi } from '@/core/school.api';
import { ToastService } from '@/core/toast.service';
import { LoadFailed } from '@/shared/load-failed';
import { AppButton, AppEmpty, AppSkeleton } from '@/ui';

/** Everyone is here until someone says otherwise. */
@Component({
  selector: 'app-class-register',
  imports: [AppButton, AppEmpty, AppSkeleton, LoadFailed, LucideChevronLeft, LucideChevronRight, TranslocoDirective],
  template: `
    <div *transloco="let t" class="flex flex-col gap-4">
      <div class="flex flex-wrap items-center gap-3">
        <div class="flex items-center gap-1">
          <button
            appButton
            type="button"
            variant="outline"
            size="icon"
            [attr.aria-label]="t('register.before')"
            (click)="turn(-1)"
          >
            <svg lucideChevronLeft aria-hidden="true" class="rtl:-scale-x-100"></svg>
          </button>
          <h2 class="min-w-40 text-center font-semibold text-fg">
            {{
              day() === today ? t('register.today') : formats.date(day(), 'weekday') + ' ' + formats.date(day(), 'day')
            }}
          </h2>
          <button
            appButton
            type="button"
            variant="outline"
            size="icon"
            [attr.aria-label]="t('register.after')"
            [disabled]="day() === today"
            (click)="turn(1)"
          >
            <svg lucideChevronRight aria-hidden="true" class="rtl:-scale-x-100"></svg>
          </button>
        </div>
        @if (found.hasValue() && found.value().students.length) {
          <p role="status" class="text-sm text-fg-muted">
            {{ t('register.count', { here: here(), all: found.value().students.length }) }}
          </p>
          <button
            appButton
            type="button"
            size="lg"
            class="ms-auto"
            [isBusy]="change.isBusy()"
            [disabled]="isSaved()"
            (click)="handleSave()"
          >
            {{ t(isSaved() ? 'register.saved' : 'register.save') }}
          </button>
        }
      </div>
      @if (found.error()) {
        <app-load-failed (again)="found.reload()" />
      } @else if (!found.hasValue()) {
        <app-skeleton class="h-96 rounded-lg" />
      } @else if (!found.value().students.length) {
        <app-empty [title]="t('students.emptyTitle')" [text]="t('students.emptyText')" />
      } @else {
        <ol class="overflow-hidden rounded-lg border border-border exercise-page py-[2.25rem]">
          @for (student of found.value().students; track student.id; let index = $index) {
            <li class="grid grid-cols-[3.25rem_1fr_auto] items-center gap-x-3 pe-3" style="height: 2.25rem">
              <span class="text-center text-sm text-fg-muted">{{ index + 1 }}</span>
              <bdi class="truncate text-fg" [class.line-through]="marks()[student.id] === 'away'">{{
                student.name
              }}</bdi>
              <span role="radiogroup" class="flex gap-1" [attr.aria-label]="student.name">
                @for (mark of all; track mark) {
                  <button
                    type="button"
                    role="radio"
                    class="h-7 min-w-8 cursor-pointer rounded-md px-2 text-sm leading-none font-semibold text-fg-muted focus-ring hover:bg-hover sm:min-w-16"
                    [class]="(marks()[student.id] ?? 'here') === mark ? looks[mark] : ''"
                    [attr.aria-checked]="(marks()[student.id] ?? 'here') === mark"
                    [attr.aria-label]="t('marks.' + mark)"
                    (click)="handleMark(student.id, mark)"
                  >
                    <span aria-hidden="true" class="sm:hidden">{{ t('marks.short.' + mark) }}</span>
                    <span aria-hidden="true" class="max-sm:hidden">{{ t('marks.' + mark) }}</span>
                  </button>
                }
              </span>
            </li>
          }
        </ol>
      }
    </div>
  `,
})
export class ClassRegister {
  private readonly api = inject(SchoolApi);
  private readonly toasts = inject(ToastService);
  private readonly transloco = inject(TranslocoService);
  protected readonly change = injectChange();
  protected readonly formats = inject(FormatsService);
  protected readonly all = MARKS;
  protected readonly looks: Record<Mark, string> = {
    here: 'bg-success-subtle text-success!',
    late: 'bg-warning-subtle text-warning!',
    away: 'bg-accent text-accent-fg!',
  };
  protected readonly today = toDay();

  readonly classId = input.required<string>();
  protected readonly day = signal(this.today);

  protected readonly found = resource({
    params: () => ({ classId: this.classId(), day: this.day() }),
    loader: async ({ params: { classId, day } }) => {
      const [students, marks] = await Promise.all([this.api.students(classId), this.api.register(classId, day)]);
      return { students, marks };
    },
  });
  /** As it was saved, until someone marks. */
  protected readonly marks = linkedSignal<Record<string, Mark>>(() =>
    this.found.hasValue() ? this.found.value().marks : {},
  );
  protected readonly here = computed(
    () =>
      (this.found.hasValue() ? this.found.value().students : []).filter(({ id }) => this.marks()[id] !== 'away').length,
  );
  protected readonly isSaved = computed(() => {
    if (!this.found.hasValue()) return false;
    const { students, marks } = this.found.value();
    return students.every(({ id }) => marks[id] && marks[id] === this.marks()[id]);
  });

  protected turn(days: number): void {
    this.day.update((day) => addDays(day, days));
  }

  protected handleMark(student: string, mark: Mark): void {
    this.marks.update((marks) => ({ ...marks, [student]: mark }));
  }

  protected async handleSave(): Promise<void> {
    if (!this.found.hasValue()) return;
    const { students } = this.found.value();
    const marks = Object.fromEntries(students.map(({ id }) => [id, this.marks()[id] ?? 'here']));
    if (!(await this.change.run(() => this.api.saveRegister(this.classId(), this.day(), marks)))) return;
    this.found.set({ students, marks });
    this.toasts.show(this.transloco.translate('register.done'));
  }
}
