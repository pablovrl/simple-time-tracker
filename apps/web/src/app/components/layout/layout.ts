import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../services/auth.service';
import { ThemeService } from '../../services/theme.service';
import { TimeTracker } from '../time-tracker/time-tracker';
import { RouterLink, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-layout',
  imports: [TimeTracker, RouterLink, RouterOutlet, FormsModule],
  templateUrl: './layout.html',
})
export class Layout {
  private readonly auth = inject(AuthService);
  protected readonly theme = inject(ThemeService);

  protected logout(event: MouseEvent) {
    event.preventDefault();
    this.auth.logout();
  }
}
