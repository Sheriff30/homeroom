import { Component, computed, inject, input, resource } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { LucideArrowLeft, LucideTrash2 } from '@lucide/angular';

import { injectChange } from '@/core/change';
import { SchoolApi } from '@/core/school.api';
import { LoadFailed } from '@/shared/load-failed';
import { AppButton, AppEmpty, AppSkeleton, DialogService } from '@/ui';

import { ClassGradebook } from './class-gradebook';
import { ClassHomework } from './class-homework';
import { ClassRegister } from './class-register';
import { ClassStudents } from './class-students';

const TABS = ['register', 'marks', 'homework', 'students'] as const;
type Tab = (typeof TABS)[number];

@Component({
  selector: 'app-class',
  imports: [
    AppButton,
    AppEmpty,
    AppSkeleton,
    ClassGradebook,
    ClassHomework,
    ClassRegister,
    ClassStudents,
    LoadFailed,
    LucideArrowLeft,
    LucideTrash2,
    RouterLink,
    TranslocoDirective,
  ],
  template: `
    <div *transloco="let t" class="flex flex-col gap-6">
      <a
        routerLink="/app/classes"
        class="flex items-center gap-1.5 self-start rounded-sm text-sm text-fg-muted focus-ring hover:text-fg"
      >
        <svg lucideArrowLeft aria-hidden="true" class="size-4 rtl:-scale-x-100"></svg>
        {{ t('nav.classes') }}
      </a>
      @if (classes.error()) {
        <app-load-failed (again)="classes.reload()" />
      } @else if (found(); as found) {
        <header class="flex items-start justify-between gap-4">
          <h1 class="flex flex-wrap items-baseline gap-x-4 text-fg">
            <span class="font-display text-6xl"
              ><bdi>{{ found.name }}</bdi></span
            >
            <span class="text-xl"
              ><bdi>{{ found.subject }}</bdi></span
            >
          </h1>
          <button
            appButton
            type="button"
            variant="ghost"
            size="icon"
            [attr.aria-label]="t('class.remove')"
            (click)="handleRemove(found.name)"
          >
            <svg lucideTrash2 aria-hidden="true"></svg>
          </button>
        </header>
        <nav class="flex gap-1 overflow-x-auto border-b-2 border-border" [attr.aria-label]="t('class.parts')">
          @for (each of tabs; track each) {
            <a
              routerLink="."
              [queryParams]="{ tab: each === 'register' ? null : each }"
              class="focus-ring-inset -mb-0.5 rounded-t-md border-b-4 border-transparent px-4 py-2.5 font-medium whitespace-nowrap text-fg-muted hover:text-fg aria-[current]:border-accent aria-[current]:text-fg"
              [attr.aria-current]="each === tab() ? 'page' : null"
              >{{ t('class.' + each) }}</a
            >
          }
        </nav>
        @switch (tab()) {
          @case ('marks') {
            <app-class-gradebook [classId]="found.id" />
          }
          @case ('homework') {
            <app-class-homework [classId]="found.id" />
          }
          @case ('students') {
            <app-class-students [found]="found" (changed)="classes.reload()" />
          }
          @default {
            <app-class-register [classId]="found.id" />
          }
        }
      } @else if (classes.hasValue()) {
        <app-empty [title]="t('class.gone')" />
      } @else {
        <app-skeleton class="h-96 rounded-lg" />
      }
    </div>
  `,
})
export class ClassPage {
  private readonly api = inject(SchoolApi);
  private readonly dialogs = inject(DialogService);
  private readonly router = inject(Router);
  private readonly transloco = inject(TranslocoService);
  private readonly change = injectChange();
  protected readonly tabs = TABS;

  // From the address.
  readonly id = input.required<string>();
  readonly tab = input('register', {
    transform: (value: unknown): Tab => TABS.find((tab) => tab === value) ?? 'register',
  });

  protected readonly classes = resource({ loader: () => this.api.classes() });
  protected readonly found = computed(() =>
    this.classes.hasValue() ? this.classes.value().find(({ id }) => id === this.id()) : undefined,
  );

  protected handleRemove(name: string): void {
    this.dialogs.confirm({
      title: this.transloco.translate('class.removeAsk', { name }),
      text: this.transloco.translate('class.removeText'),
      action: this.transloco.translate('common.delete'),
      onConfirm: async () => {
        if (await this.change.run(() => this.api.removeClass(this.id())))
          await this.router.navigateByUrl('/app/classes');
      },
    });
  }
}
