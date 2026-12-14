import { Component, inject } from '@angular/core';
import { CurrencyPipe, DOCUMENT } from '@angular/common';
import { LucideCalendarDays, LucideClock, LucideSquare, LucideWallet } from '@lucide/angular';
import { AuthService } from '../../services/auth.service';
import { Card } from '../../components/card/card';
import { DataTable } from '../../components/data-table/data-table';
import { ThemeSelector } from '../../components/theme-selector/theme-selector';

@Component({
  selector: 'app-login',
  imports: [
    Card,
    CurrencyPipe,
    DataTable,
    LucideCalendarDays,
    LucideClock,
    LucideSquare,
    LucideWallet,
    ThemeSelector,
  ],
  templateUrl: './login.html',
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly document = inject(DOCUMENT);
  protected readonly sampleWeek = [
    { day: 'mon', hours: 2 },
    { day: 'tue', hours: 3 },
    { day: 'wed', hours: 1.5 },
    { day: 'thu', hours: 2.5 },
    { day: 'fri', hours: 3.5 },
  ];
  protected readonly sampleTasks = [
    { title: 'website redesign', client: 'studio north', hours: 5, rate: 60, recentHours: 2 },
    { title: 'client research', client: 'fieldwork', hours: 4, rate: 55, recentHours: 2 },
    { title: 'qa review', client: 'studio north', hours: 3.5, rate: 30, recentHours: 1.5 },
  ];
  protected readonly sampleEarnings = this.sampleTasks.reduce(
    (total, task) => total + task.hours * task.rate,
    0,
  );
  protected readonly longestTaskHours = Math.max(...this.sampleTasks.map((task) => task.hours));

  protected login() {
    this.document.defaultView?.location.assign(this.auth.loginUrl);
  }
}
