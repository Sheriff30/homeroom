import { DialogRef } from '@angular/cdk/dialog';
import { Component, inject, signal } from '@angular/core';
import { form, FormField, FormRoot, maxLength, required } from '@angular/forms/signals';
import { TranslocoDirective } from '@jsverse/transloco';

import { SchoolApi } from '@/core/school.api';
import { type Problem, submission } from '@/core/submission';
import { AppButton, AppDialog, AppField, AppFormError, AppInput, AppSpinner } from '@/ui';

/** Closes with the new class's id. */
@Component({
  selector: 'app-class-form',
  imports: [
    AppButton,
    AppDialog,
    AppField,
    AppFormError,
    AppInput,
    AppSpinner,
    FormField,
    FormRoot,
    TranslocoDirective,
  ],
  template: `
    <app-dialog *transloco="let t" [title]="t('classes.add')">
      <form [formRoot]="form" class="flex flex-col gap-4">
        <app-form-error [kind]="problem()" class="empty:hidden" />
        <div class="grid grid-cols-[8rem_1fr] gap-4">
          <app-field [label]="t('classes.name')" [control]="form.name">
            <input appInput type="text" dir="auto" autocomplete="off" placeholder="7B" [formField]="form.name" />
          </app-field>
          <app-field [label]="t('classes.subject')" [control]="form.subject">
            <input appInput type="text" dir="auto" autocomplete="off" [formField]="form.subject" />
          </app-field>
        </div>
        <button appButton type="submit" size="lg" [isBusy]="form().submitting()">
          @if (form().submitting()) {
            <app-spinner />
          }
          {{ t('common.save') }}
        </button>
      </form>
    </app-dialog>
  `,
})
export class ClassForm {
  private readonly api = inject(SchoolApi);
  private readonly dialog = inject<DialogRef<string>>(DialogRef);
  private readonly details = signal({ name: '', subject: '' });
  protected readonly problem = signal<string | undefined>(undefined);
  protected readonly form = form(
    this.details,
    (path) => {
      required(path.name);
      maxLength(path.name, 30);
      required(path.subject);
      maxLength(path.subject, 40);
    },
    { submission: submission(this.problem, () => this.handleSubmit()) },
  );

  private async handleSubmit(): Promise<Problem> {
    const { name, subject } = this.details();
    try {
      this.dialog.close(await this.api.addClass({ name: name.trim(), subject: subject.trim() }));
      return;
    } catch {
      return { kind: 'connection' };
    }
  }
}
