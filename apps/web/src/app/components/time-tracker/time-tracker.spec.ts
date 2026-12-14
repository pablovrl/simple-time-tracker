import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { API_URL } from '../../api.config';
import { TimeEntry } from '../../services/time-entries.service';
import { TimeTracker } from './time-tracker';

const startedAt = '2026-12-13T12:00:00.000Z';
const timeEntry: TimeEntry = {
  id: 'entry',
  taskId: 'clikma-task',
  taskTitle: 'coding',
  description: 'coding',
  startedAt,
  endedAt: null,
  hourlyRate: '1000',
  currency: 'CLP',
  amount: null,
};

let fixture: ComponentFixture<TimeTracker>;
let http: HttpTestingController;
let title: Title;
let tracker: HTMLElement;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
  vi.setSystemTime(new Date(startedAt));

  TestBed.configureTestingModule({
    imports: [TimeTracker],
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: API_URL, useValue: '/api' },
    ],
  });
  http = TestBed.inject(HttpTestingController);
  title = TestBed.inject(Title);
});

afterEach(() => {
  try {
    http.verify();
  } finally {
    TestBed.resetTestingModule();
    vi.useRealTimers();
  }
});

function mount(activeEntry: TimeEntry | null) {
  fixture = TestBed.createComponent(TimeTracker);
  tracker = fixture.nativeElement;
  fixture.detectChanges();

  http.expectOne({ method: 'GET', url: '/api/timer' }).flush({ timeEntry: activeEntry });
  http.expectOne({ method: 'GET', url: '/api/tasks' }).flush({
    tasks: [
      { id: 'allride-task', title: 'coding', client: 'allride' },
      { id: 'clikma-task', title: 'coding', client: 'clikma' },
    ],
  });
  fixture.detectChanges();
}

it('starts the selected task, updates the tab title, and resets it after stopping', () => {
  mount(null);
  expect(title.getTitle()).toBe('simple time tracker');

  tracker.querySelector<HTMLButtonElement>('button[aria-label="select a task"]')!.click();
  fixture.detectChanges();
  const options = tracker.querySelectorAll<HTMLButtonElement>('#available-tasks button');
  Array.from(options).find((option) => option.textContent?.includes('clikma'))!.click();

  const start = http.expectOne({ method: 'POST', url: '/api/timer/start' });
  expect(start.request.body).toEqual({ taskId: 'clikma-task', description: 'coding' });
  start.flush({ timeEntry });
  fixture.detectChanges();
  expect(title.getTitle()).toBe('coding — 00:00:00');

  vi.advanceTimersByTime(3000);
  fixture.detectChanges();
  const elapsed = tracker.querySelector('button[aria-label^="edit start time"]');
  expect(elapsed?.textContent?.trim()).toBe('00:00:03');
  expect(title.getTitle()).toBe('coding — 00:00:03');

  tracker.querySelector<HTMLButtonElement>('button[aria-label="stop timer"]')!.click();
  const stop = http.expectOne({ method: 'POST', url: '/api/timer/stop' });
  fixture.detectChanges();
  expect(title.getTitle()).toBe('coding — 00:00:03');

  stop.flush({ timeEntry: { ...timeEntry, endedAt: new Date().toISOString() } });
  fixture.detectChanges();
  expect(tracker.querySelector('button[aria-label="stop timer"]')).toBeNull();
  expect(tracker.querySelector('[aria-label="elapsed time"]')?.textContent).toBe('00:00:00');
  expect(title.getTitle()).toBe('simple time tracker');
});

it('restores an already running timer using its original start time', () => {
  vi.setSystemTime(new Date('2026-12-13T12:12:34.000Z'));
  mount(timeEntry);

  const elapsed = tracker.querySelector('button[aria-label^="edit start time"]');
  expect(elapsed?.textContent?.trim()).toBe('00:12:34');
  expect(title.getTitle()).toBe('coding — 00:12:34');
  http.expectNone({ method: 'POST', url: '/api/timer/start' });
});

it('keeps the timer running and allows a retry if stopping fails', () => {
  mount(timeEntry);
  const stopButton = tracker.querySelector<HTMLButtonElement>('button[aria-label="stop timer"]')!;
  stopButton.click();
  http.expectOne({ method: 'POST', url: '/api/timer/stop' }).flush(null, {
    status: 500,
    statusText: 'Internal Server Error',
  });
  fixture.detectChanges();

  expect(tracker.querySelector('[role="alert"]')?.textContent).toContain('unable to stop the timer');
  expect(stopButton.disabled).toBe(false);
  vi.advanceTimersByTime(1000);
  fixture.detectChanges();
  expect(title.getTitle()).toBe('coding — 00:00:01');

  stopButton.click();
  http.expectOne({ method: 'POST', url: '/api/timer/stop' }).flush({
    timeEntry: { ...timeEntry, endedAt: new Date().toISOString() },
  });
  fixture.detectChanges();
  expect(title.getTitle()).toBe('simple time tracker');
});
