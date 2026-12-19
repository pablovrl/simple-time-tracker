import { Component, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ChartComponent } from 'ng-apexcharts';
import type {
  ApexAxisChartSeries,
  ApexChart,
  ApexXAxis,
  ApexYAxis,
  ApexTooltip,
  ApexGrid,
  ApexStroke,
} from 'ng-apexcharts';
import {
  LucideClock,
  LucideWallet,
  LucideCalendarDays,
  LucideChartNoAxesColumn,
} from '@lucide/angular';
import { Input } from '../../components/input/input';
import { Card } from '../../components/card/card';
import { Skeleton } from '../../components/skeleton/skeleton';
import { MoneyPipe } from '../../pipes/money.pipe';
import { DashboardService, DashboardSummary } from '../../services/dashboard.service';
import { TimeEntriesService } from '../../services/time-entries.service';
import { ThemeService } from '../../services/theme.service';
import { filter } from 'rxjs';

const chartPalettes = {
  paper: ['#171717', '#525252', '#8a8a8a', '#bdbdbd', '#333333', '#6e6e6e', '#a3a3a3', '#d4d4d4'],
  graphite: ['#f5f5f5', '#bdbdbd', '#8a8a8a', '#626262', '#dedede', '#a3a3a3', '#757575', '#cfcfcf'],
  ocean: ['#075e82', '#21939f', '#73bacf', '#314f7a', '#3e79ae', '#138078', '#99d5d7', '#527a8e'],
  sand: ['#9c472e', '#b17835', '#d79668', '#6f4a36', '#d4b061', '#a85d53', '#e2bda5', '#866331'],
  forest: ['#286348', '#698b42', '#9bb778', '#385d5a', '#539262', '#768357', '#b2ccb1', '#537647'],
  plum: ['#c899da', '#ae80bf', '#e0b1ce', '#8e6cb7', '#dcb3ea', '#ac728b', '#f1cadb', '#9c8ed0'],
  midnight: ['#85b8ff', '#57abca', '#a8a9ef', '#587ad5', '#a0d5e8', '#6d83b3', '#c4d8f8', '#839edb'],
  rose: ['#9f2852', '#c45373', '#e59aaa', '#763d60', '#b36a85', '#c86d5d', '#ecb5bb', '#905264'],
  amber: ['#f0b55b', '#cf8448', '#f6d187', '#a37348', '#e39a64', '#c9a45e', '#ffe0a3', '#b48952'],
  terminal: ['#73e596', '#40b779', '#b3e476', '#479f80', '#a4edb5', '#65c4a6', '#d2f8d9', '#83ab54'],
  lavender: ['#6944ad', '#9272c5', '#b49bd9', '#514181', '#95669c', '#7979b9', '#cab5e6', '#7b5a9b'],
};
const darkChartThemes = ['graphite', 'plum', 'midnight', 'amber', 'terminal'];

function localMidnight(value: string) {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function escapeHtml(value: string) {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[character]!,
  );
}

function dateKey(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

function currentWeek() {
  const start = new Date();
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  const end = new Date(start);
  end.setDate(start.getDate() + 6);

  return { start: dateKey(start), end: dateKey(end) };
}

type DatePreset = 'this week' | 'last week' | 'this month' | 'last month';
type HoursGrouping = 'day' | 'week' | 'month';

function endOfPeriod(date: Date, grouping: HoursGrouping) {
  if (grouping === 'month') return new Date(date.getFullYear(), date.getMonth() + 1, 0);
  if (grouping === 'week') {
    const daysUntilSunday = 6 - ((date.getDay() + 6) % 7);
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() + daysUntilSunday);
  }
  return date;
}

const dateRangeStorageKey = 'home.dateRange';

function savedDateRange() {
  try {
    const range = JSON.parse(localStorage.getItem(dateRangeStorageKey) ?? 'null');
    const validDate = (value: unknown): value is string =>
      typeof value === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(value) &&
      dateKey(localMidnight(value)) === value;
    if (range && validDate(range.start) && validDate(range.end) && range.start <= range.end) {
      return { start: range.start as string, end: range.end as string };
    }
  } catch {
    // Storage may be unavailable or contain malformed data.
  }
  return currentWeek();
}

@Component({
  selector: 'app-home',
  imports: [
    Input,
    Card,
    Skeleton,
    FormsModule,
    MoneyPipe,
    LucideClock,
    LucideWallet,
    LucideCalendarDays,
    LucideChartNoAxesColumn,
    ChartComponent,
  ],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home {
  private readonly dashboard = inject(DashboardService);
  private readonly entries = inject(TimeEntriesService);
  private readonly theme = inject(ThemeService);
  private readonly refresh = signal(0);
  private readonly initialRange = savedDateRange();
  protected readonly startDate = signal(this.initialRange.start);
  protected readonly endDate = signal(this.initialRange.end);
  protected readonly datePresets: DatePreset[] = [
    'this week',
    'last week',
    'this month',
    'last month',
  ];
  protected readonly activePreset = computed(() =>
    this.datePresets.find((preset) => {
      const range = this.presetRange(preset);
      return range.start === this.startDate() && range.end === this.endDate();
    }),
  );
  protected readonly summary = signal<DashboardSummary | null>(null);
  private readonly displayedRange = signal(this.initialRange);
  protected readonly loading = signal(false);
  protected readonly error = signal(false);
  protected readonly invalidRange = computed(
    () => !this.startDate() || !this.endDate() || this.startDate() > this.endDate(),
  );

  private presetRange(preset: DatePreset) {
    const now = new Date();
    let start: Date;
    let end: Date;
    if (preset === 'this week' || preset === 'last week') {
      start = localMidnight(currentWeek().start);
      if (preset === 'last week') start.setDate(start.getDate() - 7);
      end = new Date(start);
      end.setDate(start.getDate() + 6);
    } else {
      const month = now.getMonth() - (preset === 'last month' ? 1 : 0);
      start = new Date(now.getFullYear(), month, 1);
      end = new Date(now.getFullYear(), month + 1, 0);
    }
    return { start: dateKey(start), end: dateKey(end) };
  }

  protected selectPreset(preset: DatePreset) {
    const range = this.presetRange(preset);
    this.startDate.set(range.start);
    this.endDate.set(range.end);
  }
  protected readonly workedTime = computed(() => {
    const seconds = Math.floor(this.summary()?.workedSeconds ?? 0);
    return `${Math.floor(seconds / 3600)}h ${Math.floor(seconds / 60) % 60}m ${seconds % 60}s`;
  });
  protected readonly averageDailyTime = computed(() => {
    const seconds = Math.floor(this.summary()?.averageDailySeconds ?? 0);
    return `${Math.floor(seconds / 3600)}h ${Math.floor(seconds / 60) % 60}m ${seconds % 60}s`;
  });
  protected readonly hoursGrouping = computed<HoursGrouping>(() => {
    const { start, end } = this.displayedRange();
    const days = (Date.parse(end) - Date.parse(start)) / 86_400_000 + 1;
    if (days <= 31) return 'day';
    return days <= 90 ? 'week' : 'month';
  });
  private readonly hoursPeriods = computed(() => {
    const summary = this.summary();
    if (this.invalidRange() || !summary) return [];
    const { start, end } = this.displayedRange();
    const grouping = this.hoursGrouping();
    const recorded = new Map(summary.dailyHours.map((day) => [day.date, day.workedSeconds]));
    const periods = [];
    const lastDate = localMidnight(end);
    let date = localMidnight(start);
    while (date <= lastDate) {
      const periodStart = new Date(date);
      const boundary = endOfPeriod(date, grouping);
      const periodEnd = boundary < lastDate ? boundary : lastDate;
      let seconds = 0;
      while (date <= periodEnd) {
        seconds += recorded.get(dateKey(date)) ?? 0;
        date = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
      }
      periods.push({
        label: periodStart.toLocaleDateString(
          undefined,
          grouping === 'month'
            ? { month: 'short', year: 'numeric' }
            : { day: 'numeric', month: 'short' },
        ),
        start: dateKey(periodStart),
        end: dateKey(periodEnd),
        seconds,
      });
    }
    return periods;
  });
  protected readonly chart: ApexChart = {
    type: 'bar',
    height: 280,
    toolbar: { show: false },
    fontFamily: 'inherit',
    foreColor: 'var(--theme-muted)',
  };
  protected readonly chartGrid: ApexGrid = { borderColor: 'var(--theme-border)' };
  protected readonly chartColors = computed(() => [this.taskColors()[0]]);
  protected readonly chartTooltip = computed<ApexTooltip>(() => ({
    theme: darkChartThemes.includes(this.theme.preference()) ? 'dark' : 'light',
  }));
  protected readonly hoursTooltip = computed<ApexTooltip>(() => ({
    ...this.chartTooltip(),
    x: {
      formatter: (label, options) => {
        const period = this.hoursPeriods()[options?.dataPointIndex ?? -1];
        if (!period) return String(label ?? '');
        return period.start === period.end ? period.start : `${period.start} – ${period.end}`;
      },
    },
    y: {
      formatter: (hours) => {
        if (hours === null) return '';
        const minutes = Math.round(hours * 60);
        return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
      },
    },
  }));
  protected readonly chartSeries = computed<ApexAxisChartSeries>(() => [
    {
      name: 'hours worked',
      data: this.hoursPeriods().map((period) => period.seconds / 3600),
    },
  ]);
  protected readonly chartXAxis = computed<ApexXAxis>(() => ({
    categories: this.hoursPeriods().map((period) => period.label),
    axisBorder: { color: 'var(--theme-border)' },
    axisTicks: { color: 'var(--theme-border)' },
  }));
  protected readonly chartYAxis: ApexYAxis = {
    min: 0,
    title: { text: 'hours' },
    labels: { formatter: (value) => `${Number(value.toFixed(2))} h` },
  };
  protected readonly taskDistribution = computed(() =>
    (this.summary()?.taskDistribution ?? []).filter((task) => task.workedSeconds > 0),
  );
  protected readonly taskSeries = computed(() =>
    this.taskDistribution().map((task) => task.workedSeconds / 3600),
  );
  protected readonly taskColors = computed(() => chartPalettes[this.theme.preference()]);
  protected readonly taskStroke: ApexStroke = { colors: ['var(--theme-surface)'], width: 2 };
  protected readonly taskLabels = computed(() =>
    this.taskDistribution().map((task) => `${task.title} — ${task.client}`),
  );
  protected readonly taskChart: ApexChart = {
    type: 'donut',
    height: 280,
    fontFamily: 'inherit',
    toolbar: { show: false },
    foreColor: 'var(--theme-text)',
  };
  protected readonly taskTooltip = computed<ApexTooltip>(() => ({
    ...this.chartTooltip(),
    fillSeriesColor: false,
    custom: ({ seriesIndex }) => {
      const task = this.taskDistribution()[seriesIndex];
      if (!task) return '';
      const seconds = Math.floor(task.workedSeconds);
      const percentage = this.summary()?.workedSeconds
        ? (task.workedSeconds / this.summary()!.workedSeconds) * 100
        : 0;
      const money = task.earnings
        .map(
          (earning) =>
            `<div>${escapeHtml(earning.currency)} ${escapeHtml(new MoneyPipe().transform(earning.amount, earning.currency))}</div>`,
        )
        .join('');
      return `<div style="padding:12px">
        <strong>${escapeHtml(task.title)}</strong>
        <div>${escapeHtml(task.client)}</div>
        <div>${Math.floor(seconds / 3600)}h ${Math.floor(seconds / 60) % 60}m ${seconds % 60}s</div>
        <div>${percentage.toFixed(1)}%</div>${money}</div>`;
    },
  }));

  constructor() {
    this.entries.changes
      .pipe(
        filter((change) => change !== 'started' && change !== 'active-updated'),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.reload());

    effect(() => {
      const start = this.startDate();
      const end = this.endDate();
      if (this.invalidRange()) return;
      try {
        localStorage.setItem(dateRangeStorageKey, JSON.stringify({ start, end }));
      } catch {
        // Keep the dashboard usable when browser storage is unavailable.
      }
    });

    effect((onCleanup) => {
      this.refresh();
      this.error.set(false);
      if (this.invalidRange()) {
        this.loading.set(false);
        return;
      }
      const start = this.startDate();
      const end = this.endDate();
      const from = localMidnight(start);
      const to = localMidnight(end);
      // Advance a calendar day, not 24 hours, to respect daylight saving changes.
      to.setDate(to.getDate() + 1);
      this.loading.set(true);
      const subscription = this.dashboard.summary(from.toISOString(), to.toISOString()).subscribe({
        next: (summary) => {
          this.displayedRange.set({ start, end });
          this.summary.set(summary);
          this.loading.set(false);
        },
        error: () => {
          this.error.set(true);
          this.loading.set(false);
        },
      });
      onCleanup(() => subscription.unsubscribe());
    });
  }

  protected reload() {
    this.refresh.update((value) => value + 1);
  }
}
