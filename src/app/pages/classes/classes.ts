import { Component, inject, resource } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { LucideNotebookText, LucidePlus } from '@lucide/angular';

import { SchoolApi } from '@/core/school.api';
import { LoadFailed } from '@/shared/load-failed';
import { PageHeader } from '@/shared/page-header';
import { AppButton, AppEmpty, AppSkeleton, DialogService } from '@/ui';

import { ClassForm } from './class-form';

const COVERS = ['bg-chart-2', 'bg-chart-3', 'bg-chart-5', 'bg-chart-4', 'bg-accent'];

/** The classes, as the exercise books they fill. */
@Component({
  selector: 'app-classes',
  imports: [
    AppButton,
    AppEmpty,
    AppSkeleton,
    LoadFailed,
    LucideNotebookText,
    LucidePlus,
    PageHeader,
    RouterLink,
    TranslocoDirective,
  ],
  template: `
    <div *transloco="let t" class="flex flex-col gap-8">
      <app-page-header [title]="t('nav.classes')" [text]="t('classes.text')">
        <button appButton type="button" (click)="handleAdd()">
          <svg lucidePlus aria-hidden="true"></svg>
          {{ t('classes.add') }}
        </button>
      </app-page-header>
      @if (classes.error()) {
        <app-load-failed (again)="classes.reload()" />
      } @else if (!classes.hasValue()) {
        <app-skeleton class="h-64 rounded-lg" />
      } @else if (!classes.value().length) {
        <app-empty [title]="t('classes.emptyTitle')" [text]="t('classes.emptyText')"
          ><svg lucideNotebookText></svg
        ></app-empty>
      } @else {
        <ul class="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
          @for (each of classes.value(); track each.id; let index = $index) {
            <li>
              <a
                [routerLink]="['/app/classes', each.id]"
                class="relative flex aspect-[3/4] flex-col justify-between overflow-hidden rounded-s-sm rounded-e-lg p-4 ps-7 text-surface shadow-raised focus-ring transition-transform hover:-translate-y-1"
                [class]="covers[index % covers.length]"
              >
                <!-- The tape along its back. -->
                <span aria-hidden="true" class="absolute inset-y-0 start-0 w-3.5 bg-fg/35"></span>
                <span class="rounded-sm bg-surface p-3 text-fg">
                  <strong class="block font-display text-5xl leading-none font-normal"
                    ><bdi>{{ each.name }}</bdi></strong
                  >
                  <bdi class="mt-1 block truncate border-t border-border pt-1 text-sm">{{ each.subject }}</bdi>
                </span>
                <span class="text-sm font-medium">{{ t('classes.students', { count: each.students }) }}</span>
              </a>
            </li>
          }
        </ul>
      }
    </div>
  `,
})
export class Classes {
  private readonly api = inject(SchoolApi);
  private readonly dialogs = inject(DialogService);
  private readonly router = inject(Router);
  protected readonly covers = COVERS;
  protected readonly classes = resource({ loader: () => this.api.classes() });

  protected handleAdd(): void {
    this.dialogs.open<string>(ClassForm).closed.subscribe((id) => {
      if (id) void this.router.navigate(['/app/classes', id], { queryParams: { tab: 'students' } });
    });
  }
}
