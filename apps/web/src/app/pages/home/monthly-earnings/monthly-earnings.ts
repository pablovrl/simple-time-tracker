import { Component, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { LucideChevronLeft, LucideChevronRight } from '@lucide/angular';
import { ChartComponent } from 'ng-apexcharts';
import type {
  ApexAxisChartSeries,
  ApexChart,
  ApexTooltip,
  ApexXAxis,
  ApexYAxis,
} from 'ng-apexcharts';
import { catchError, EMPTY, finalize, merge, startWith, Subject, switchMap } from 'rxjs';
import { Card } from '../../../components/card/card';
import { Select } from '../../../components/select/select';
import { Skeleton } from '../../../components/skeleton/skeleton';
import { MoneyPipe } from '../../../pipes/money.pipe';
import { DashboardService } from '../../../services/dashboard.service';
import type { MonthlyEarning } from '../../../services/dashboard.service';
import { TimeEntriesService } from '../../../services/time-entries.service';

const shortMonth = new Intl.DateTimeFormat(undefined, { month: 'short' });
const longMonth = new Intl.DateTimeFormat(undefined, { month: 'long' });
const compactNumber = new Intl.NumberFormat(undefined, {
  notation: 'compact',
  maximumFractionDigits: 2,
});

@Component({
  selector: 'app-monthly-earnings',
  imports: [Card, Select, Skeleton, FormsModule, ChartComponent, LucideChevronLeft, LucideChevronRight],
  templateUrl: './monthly-earnings.html',
})
export class MonthlyEarnings {
  readonly colors = input.required<string[]>();
  readonly tooltipTheme = input<ApexTooltip['theme']>();

  private readonly dashboard = inject(DashboardService);
  private readonly entries = inject(TimeEntriesService);
  private readonly retry = new Subject<void>();
  protected readonly earnings = signal<MonthlyEarning[] | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal(false);
  protected readonly selectedYear = signal(new Date().getFullYear());
  protected readonly selectedCurrency = signal('');
  protected readonly chart: ApexChart = {
    type: 'line',
    height: 280,
    parentHeightOffset: 0,
    toolbar: { show: false },
    fontFamily: 'inherit',
    foreColor: 'var(--theme-muted)',
  };

  protected readonly annualEarnings = computed(() => {
    const today = new Date();
    const year = this.selectedYear();
    const yearKey = String(year).padStart(4, '0');
    const currentMonth = year === today.getFullYear() ? today.getMonth() : null;
    const earnings = this.earnings() ?? [];
    const currencies = [...new Set(earnings.map(({ currency }) => currency))].sort();
    const currency = currencies.find((value) => value === this.selectedCurrency()) ?? currencies[0];
    const amounts = new Map(
      earnings
        .filter((entry) => entry.currency === currency)
        .map(({ month, amount }) => [month, amount]),
    );

    const months = Array.from({ length: 12 }, (_, index) => {
      const date = new Date(today.getFullYear(), index, 1);
      const key = `${yearKey}-${String(index + 1).padStart(2, '0')}`;
      const future = currentMonth !== null && index > currentMonth;
      return {
        label: shortMonth.format(date),
        name: longMonth.format(date),
        amount: future ? null : (amounts.get(key) ?? '0'),
      };
    });

    return {
      currentMonth,
      currency,
      months,
      options: currencies.map((value) => ({ value, label: value })),
    };
  });

  protected readonly chartData = computed(() => {
    const { months, currency } = this.annualEarnings();
    const series: ApexAxisChartSeries = [
      {
        name: 'money earned',
        data: months.map(({ amount }) => (amount === null ? null : Number(amount))),
      },
    ];
    const xaxis: ApexXAxis = {
      categories: months.map(({ label }) => label),
      labels: { rotate: 0, hideOverlappingLabels: true },
      axisBorder: { color: 'var(--theme-border)' },
      axisTicks: { color: 'var(--theme-border)' },
    };
    const yaxis: ApexYAxis = {
      min: 0,
      title: { text: currency },
      labels: { formatter: compactNumber.format },
    };
    return { series, xaxis, yaxis };
  });

  protected readonly tooltip = computed<ApexTooltip>(() => {
    const { months, currentMonth, currency } = this.annualEarnings();
    const money = new MoneyPipe();
    return {
      theme: this.tooltipTheme(),
      x: {
        formatter: (label, options) => {
          const index = options?.dataPointIndex ?? -1;
          const month = months[index];
          if (!month) return String(label ?? '');
          return index === currentMonth ? `${month.name} (in progress)` : month.name;
        },
      },
      y: {
        formatter: (_value, options) => {
          const amount = months[options?.dataPointIndex ?? -1]?.amount;
          return amount != null && currency ? money.transform(amount, currency) : '';
        },
      },
    };
  });

  constructor() {
    merge(this.entries.completedChanges, this.retry)
      .pipe(
        startWith(undefined),
        switchMap(() => {
          this.loading.set(true);
          this.error.set(false);
          return this.dashboard.monthlyEarnings(this.selectedYear()).pipe(
            catchError(() => {
              this.error.set(true);
              return EMPTY;
            }),
            finalize(() => this.loading.set(false)),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe(({ monthlyEarnings }) => this.earnings.set(monthlyEarnings));
  }

  protected changeYear(offset: -1 | 1) {
    const year = this.selectedYear() + offset;
    if (year < 1 || year > new Date().getFullYear()) return;

    this.selectedYear.set(year);
    this.earnings.set(null);
    this.reload();
  }

  protected reload() {
    this.retry.next();
  }
}
