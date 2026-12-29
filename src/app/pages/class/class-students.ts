import { Component, computed, inject, input, output, resource, signal } from '@angular/core';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { LucideLink, LucideTrash2, LucideX } from '@lucide/angular';

import { injectChange } from '@/core/change';
import { FormatsService } from '@/core/formats.service';
import { toNames, weekdayOf } from '@/core/marks';
import { type SchoolClass, SchoolApi, type Student } from '@/core/school.api';
import { ToastService } from '@/core/toast.service';
import { LoadFailed } from '@/shared/load-failed';
import { AppButton, AppField, AppInput, AppSkeleton, DialogService } from '@/ui';

/** Any Monday, to name the days after. */
const MONDAY = new Date(2027, 0, 4);

@Component({
  selector: 'app-class-students',
  imports: [
    AppButton,
    AppField,
    AppInput,
    AppSkeleton,
    LoadFailed,
    LucideLink,
    LucideTrash2,
    LucideX,
    TranslocoDirective,
  ],
  templateUrl: './class-students.html',
})
export class ClassStudents {
  private readonly api = inject(SchoolApi);
  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);
  private readonly transloco = inject(TranslocoService);
  protected readonly change = injectChange();
  protected readonly formats = inject(FormatsService);

  readonly found = input.required<SchoolClass>();
  readonly changed = output();

  protected readonly students = resource({
    params: () => this.found().id,
    loader: ({ params }) => this.api.students(params),
  });
  protected readonly pasted = signal('');
  protected readonly names = computed(() => toNames(this.pasted()));
  protected readonly weekdays = [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({
    weekday,
    date: new Date(MONDAY.getFullYear(), 0, 3 + weekday),
  }));
  protected readonly todayIs = weekdayOf(new Date());

  protected async handleAdd(): Promise<void> {
    const names = this.names();
    if (!names.length || !(await this.change.run(() => this.api.addStudents(this.found().id, names)))) return;
    this.pasted.set('');
    this.students.reload();
    this.changed.emit();
  }

  protected async handleLink({ token }: Student): Promise<void> {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/family/${token}`);
      this.toasts.show(this.transloco.translate('students.copied'));
    } catch {
      this.toasts.show(this.transloco.translate('students.notCopied'), 'danger');
    }
  }

  protected handleRemove({ id, name }: Student): void {
    this.dialogs.confirm({
      title: this.transloco.translate('students.removeAsk', { name }),
      text: this.transloco.translate('students.removeText'),
      action: this.transloco.translate('common.delete'),
      onConfirm: async () => {
        if (!(await this.change.run(() => this.api.removeStudent(id)))) return;
        this.students.reload();
        this.changed.emit();
      },
    });
  }

  protected async handleLesson(weekday: string, starts: string, ends: string, room: HTMLInputElement): Promise<void> {
    if (!starts || !ends || ends <= starts) {
      this.toasts.show(this.transloco.translate('lessons.backwards'), 'danger');
      return;
    }
    const lesson = { weekday: Number(weekday), starts, ends, room: room.value.trim() };
    if (await this.change.run(() => this.api.addLesson(this.found().id, lesson))) this.changed.emit();
  }

  protected async handleLessonGone(id: string): Promise<void> {
    if (await this.change.run(() => this.api.removeLesson(id))) this.changed.emit();
  }
}
