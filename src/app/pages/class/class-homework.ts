import { Component, inject, input, resource, signal } from '@angular/core';
import { form, FormField, FormRoot, maxLength, required } from '@angular/forms/signals';
import { TranslocoDirective } from '@jsverse/transloco';
import { LucideTrash2 } from '@lucide/angular';

import { injectChange } from '@/core/change';
import { FormatsService } from '@/core/formats.service';
import { addDays, toDay } from '@/core/marks';
import { SchoolApi } from '@/core/school.api';
import { type Problem, submission } from '@/core/submission';
import { LoadFailed } from '@/shared/load-failed';
import { AppButton, AppField, AppFormError, AppInput, AppSkeleton } from '@/ui';

@Component({
  selector: 'app-class-homework',
  imports: [
    AppButton,
    AppField,
    AppFormError,
    AppInput,
    AppSkeleton,
    FormField,
    FormRoot,
    LoadFailed,
    LucideTrash2,
    TranslocoDirective,
  ],
  template: `
    <div *transloco="let t" class="grid gap-8 lg:grid-cols-[1fr_20rem]">
      <div>
        @if (homework.error()) {
          <app-load-failed (again)="homework.reload()" />
        } @else if (!homework.hasValue()) {
          <app-skeleton class="h-48 rounded-lg" />
        } @else {
          <ul class="min-h-48 overflow-hidden rounded-lg border border-border exercise-page py-[2.25rem]">
            @for (each of homework.value(); track each.id) {
              <li
                class="grid grid-cols-[3.25rem_1fr_auto] gap-x-3 pe-2"
                [class]="each.dueOn < today ? 'text-fg-muted' : 'text-fg'"
              >
                <span class="text-center text-xs">{{ formats.date(each.dueOn, 'day') }}</span>
                <bdi class="break-words" [class.line-through]="each.dueOn < today">{{ each.title }}</bdi>
                <button
                  type="button"
                  class="mt-1.5 flex size-6 cursor-pointer items-center justify-center rounded-md text-fg-muted focus-ring hover:text-fg"
                  [attr.aria-label]="t('homework.remove', { title: each.title })"
                  (click)="handleRemove(each.id)"
                >
                  <svg lucideTrash2 aria-hidden="true" class="size-4"></svg>
                </button>
              </li>
            } @empty {
              <li class="ps-[4.25rem] text-fg-muted">{{ t('homework.none') }}</li>
            }
          </ul>
        }
      </div>
      <form [formRoot]="form" class="flex flex-col gap-4 self-start">
        <app-form-error [kind]="problem()" class="empty:hidden" />
        <app-field [label]="t('homework.title')" [hint]="t('homework.hint')" [control]="form.title">
          <textarea appInput dir="auto" [formField]="form.title"></textarea>
        </app-field>
        <app-field [label]="t('homework.due')" [control]="form.dueOn"
          ><input appInput type="date" [formField]="form.dueOn"
        /></app-field>
        <button appButton type="submit" size="lg" [isBusy]="form().submitting()">{{ t('homework.set') }}</button>
      </form>
    </div>
  `,
})
export class ClassHomework {
  private readonly api = inject(SchoolApi);
  private readonly change = injectChange();
  protected readonly formats = inject(FormatsService);
  protected readonly today = toDay();

  readonly classId = input.required<string>();
  protected readonly homework = resource({
    params: () => this.classId(),
    loader: ({ params }) => this.api.homework(params),
  });

  private readonly task = signal({ title: '', dueOn: addDays(this.today, 1) });
  protected readonly problem = signal<string | undefined>(undefined);
  protected readonly form = form(
    this.task,
    (path) => {
      required(path.title);
      maxLength(path.title, 200);
      required(path.dueOn);
    },
    { submission: submission(this.problem, () => this.handleAdd()) },
  );

  protected async handleRemove(id: string): Promise<void> {
    if (await this.change.run(() => this.api.removeHomework(id)))
      this.homework.update((homework) => homework?.filter((each) => each.id !== id));
  }

  private async handleAdd(): Promise<Problem> {
    const { title, dueOn } = this.task();
    try {
      await this.api.addHomework(this.classId(), { title: title.trim(), dueOn });
    } catch {
      return { kind: 'connection' };
    }
    this.form().reset({ title: '', dueOn });
    this.homework.reload();
    return;
  }
}
