import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-table-pagination',
  template: `
    @if (page() > 1 || hasMore()) {
      <nav class="flex items-center justify-end gap-4" [attr.aria-label]="label()">
        <button
          type="button"
          class="min-h-11 enabled:cursor-pointer disabled:opacity-50"
          [disabled]="loading() || page() === 1"
          (click)="pageChange.emit(page() - 1)"
        >
          previous
        </button>
        <span>page {{ page() }}</span>
        <button
          type="button"
          class="min-h-11 enabled:cursor-pointer disabled:opacity-50"
          [disabled]="loading() || !hasMore()"
          (click)="pageChange.emit(page() + 1)"
        >
          next
        </button>
      </nav>
    }
  `,
})
export class TablePagination {
  readonly label = input.required<string>();
  readonly page = input.required<number>();
  readonly hasMore = input.required<boolean>();
  readonly loading = input.required<boolean>();
  readonly pageChange = output<number>();
}
