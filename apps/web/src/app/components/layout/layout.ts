import { Component, inject } from '@angular/core';
import { AuthService } from '../../services/auth.service';
import { ThemeSelector } from '../theme-selector/theme-selector';
import { TimeTracker } from '../time-tracker/time-tracker';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-layout',
  imports: [TimeTracker, RouterLink, RouterLinkActive, RouterOutlet, ThemeSelector],
  templateUrl: './layout.html',
  styleUrl: './layout.css',
})
export class Layout {
  private readonly auth = inject(AuthService);

  protected logout(event: MouseEvent) {
    event.preventDefault();
    this.auth.logout();
  }
}
