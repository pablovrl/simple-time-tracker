import { Component } from '@angular/core';

@Component({
  selector: 'app-skeleton',
  template: '',
  host: {
    class: 'block bg-secondary motion-safe:animate-pulse',
    'aria-hidden': 'true',
  },
})
export class Skeleton {}
