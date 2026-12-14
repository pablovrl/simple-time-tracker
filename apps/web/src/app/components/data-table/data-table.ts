import { Component, ViewEncapsulation } from '@angular/core';
import { Card } from '../card/card';

@Component({
  selector: 'app-data-table',
  imports: [Card],
  template: '<app-card><ng-content /></app-card>',
  styleUrl: './data-table.css',
  encapsulation: ViewEncapsulation.None,
  host: { class: 'block' },
})
export class DataTable {}
