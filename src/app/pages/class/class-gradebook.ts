import { Component, computed, inject, input, resource, signal } from '@angular/core';
import { form, FormField, FormRoot, max, maxLength, min, required } from '@angular/forms/signals';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { LucidePlus, LucideX } from '@lucide/angular';

import { injectChange } from '@/core/change';
import { FormatsService } from '@/core/formats.service';
import { averages, toDay, toPoints } from '@/core/marks';
import { SchoolApi, type Test } from '@/core/school.api';
import { type Problem, submission } from '@/core/submission';
import { LoadFailed } from '@/shared/load-failed';
import { AppButton, AppEmpty, AppField, AppFormError, AppInput, AppSkeleton, DialogService } from '@/ui';

const PASS = 0.5;

/** Who got what. Each mark is saved as soon as it is written; Enter goes down to the next student. */
@Component({
  selector: 'app-class-gradebook',
  imports: [
    AppButton,
    AppEmpty,
    AppField,
    AppFormError,
    AppInput,
    AppSkeleton,
    FormField,
    FormRoot,
    LoadFailed,
    LucidePlus,
    LucideX,
    TranslocoDirective,
  ],
  templateUrl: './class-gradebook.html',
})
export class ClassGradebook {
  private readonly api = inject(SchoolApi);
  private readonly dialogs = inject(DialogService);
  private readonly transloco = inject(TranslocoService);
  private readonly change = injectChange();
  protected readonly formats = inject(FormatsService);

  readonly classId = input.required<string>();

  protected readonly found = resource({
    params: () => this.classId(),
    loader: async ({ params }) => {
      const [students, book] = await Promise.all([this.api.students(params), this.api.gradebook(params)]);
      return { students, ...book };
    },
  });
  protected readonly tests = computed(() => (this.found.hasValue() ? this.found.value().tests : []));
  private readonly points = computed(
    () =>
      new Map(
        (this.found.hasValue() ? this.found.value().scores : []).map(({ test, student, points }) => [
          `${test} ${student}`,
          points,
        ]),
      ),
  );
  protected readonly averages = computed(() =>
    averages(this.tests(), this.found.hasValue() ? this.found.value().scores : []),
  );
  /** The cell with something in it that is no mark. */
  protected readonly wrong = signal('');

  private readonly test = signal<{ title: string; outOf: number | null; heldOn: string }>({
    title: '',
    outOf: 10,
    heldOn: toDay(),
  });
  protected readonly problem = signal<string | undefined>(undefined);
  protected readonly form = form(
    this.test,
    (path) => {
      required(path.title);
      maxLength(path.title, 40);
      required(path.outOf);
      min(path.outOf, 1);
      max(path.outOf, 1000);
      required(path.heldOn);
    },
    { submission: submission(this.problem, () => this.handleAdd()) },
  );

  protected pointsOf(test: string, student: string): number | null {
    return this.points().get(`${test} ${student}`) ?? null;
  }

  protected look(share: number | null | undefined): string {
    return share !== null && share !== undefined && share < PASS ? 'text-accent' : 'text-fg';
  }

  protected async handleScore({ id: test, outOf }: Test, student: string, input: HTMLInputElement): Promise<void> {
    const key = `${test} ${student}`;
    const read = toPoints(input.value, outOf);
    this.wrong.set(read ? '' : key);
    const before = this.pointsOf(test, student);
    if (!read || read.points === before) return;
    const put = (points: number | null) =>
      this.found.update(
        (found) =>
          found && {
            ...found,
            scores: [
              ...found.scores.filter((score) => score.test !== test || score.student !== student),
              ...(points === null ? [] : [{ test, student, points }]),
            ],
          },
      );
    put(read.points);
    if (!(await this.change.run(() => this.api.score(test, student, read.points)))) {
      put(before);
      input.value = before === null ? '' : String(before);
    }
  }

  /** Down the column, as marks are read out from a pile of papers. */
  protected handleEnter(event: Event, column: number, row: number): void {
    const cells = (event.target as HTMLElement)
      .closest('table')
      ?.querySelectorAll<HTMLInputElement>(`input[data-column="${column}"]`);
    const next = cells?.[row + 1];
    if (next) {
      next.focus();
      next.select();
    }
    if (!next) (event.target as HTMLElement).blur();
  }

  protected handleRemove({ id, title }: Test): void {
    this.dialogs.confirm({
      title: this.transloco.translate('gradebook.removeAsk', { title }),
      text: this.transloco.translate('gradebook.removeText'),
      action: this.transloco.translate('common.delete'),
      onConfirm: async () => {
        if (await this.change.run(() => this.api.removeTest(id))) this.found.reload();
      },
    });
  }

  private async handleAdd(): Promise<Problem> {
    const { title, outOf, heldOn } = this.test();
    try {
      await this.api.addTest(this.classId(), { title: title.trim(), outOf: Math.round(outOf ?? 1), heldOn });
    } catch {
      return { kind: 'connection' };
    }
    this.form().reset({ title: '', outOf, heldOn });
    this.found.reload();
    return;
  }
}
