import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, NavigationError, Router, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  templateUrl: './app.html',
})
export class App {
  private readonly router = inject(Router);
  protected readonly initialLoading = signal(!this.router.navigated);
  protected readonly startupError = signal(false);

  constructor() {
    this.router.events.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (event instanceof NavigationEnd) {
        this.initialLoading.set(false);
      } else if (event instanceof NavigationError && this.initialLoading()) {
        this.startupError.set(true);
        this.initialLoading.set(false);
      }
    });
  }
}
