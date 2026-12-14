import { Component, input } from '@angular/core';
import { Skeleton } from '../skeleton/skeleton';

@Component({
  selector: 'tbody[appTableSkeleton]',
  imports: [Skeleton],
  template: `
    @for (row of [1, 2, 3, 4, 5]; track row) {
      <tr class="table-row">
        @for (width of columns(); track $index) {
          <td><app-skeleton class="h-4" [style.width.%]="width" /></td>
        }
      </tr>
    }
  `,
  host: { 'aria-hidden': 'true' },
})
export class TableSkeleton {
  readonly columns = input.required<readonly number[]>();
}
