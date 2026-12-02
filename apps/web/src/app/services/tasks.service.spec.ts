import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { API_URL } from '../api.config';
import { Task, TasksService } from './tasks.service';

describe('TasksService cache', () => {
  let service: TasksService;
  let http: HttpTestingController;
  const input = { title: 'Website', client: 'Acme', hourlyRate: '20', currency: 'USD' };
  const task = { ...input, id: 'task' } as Task;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_URL, useValue: '/api' },
      ],
    });
    service = TestBed.inject(TasksService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('shares concurrent requests and reuses the loaded list', () => {
    service.list().subscribe();
    service.list().subscribe();
    http.expectOne('/api/tasks').flush({ tasks: [task] });
    service.list().subscribe(({ tasks }) => expect(tasks).toEqual([task]));
    http.expectNone('/api/tasks');
    expect(service.tasks()).toEqual([task]);
  });

  it('adds created tasks to the shared cache without refetching', () => {
    service.list().subscribe();
    http.expectOne('/api/tasks').flush({ tasks: [] });
    service.create(input).subscribe();
    http.expectOne({ method: 'POST', url: '/api/tasks' }).flush({ task });
    service.list().subscribe(({ tasks }) => expect(tasks).toEqual([task]));
    http.expectNone('/api/tasks');
  });

  it('keeps a new task if the initial list arrives after creation', () => {
    service.list().subscribe();
    const initial = http.expectOne('/api/tasks');
    service.create(input).subscribe();
    http.expectOne({ method: 'POST', url: '/api/tasks' }).flush({ task });
    initial.flush({ tasks: [] });
    expect(service.tasks()).toEqual([task]);
  });

  it('allows retrying a failed initial request', () => {
    service.list().subscribe({ error: () => {} });
    http.expectOne('/api/tasks').flush('offline', { status: 500, statusText: 'Server error' });
    service.list().subscribe();
    http.expectOne('/api/tasks').flush({ tasks: [task] });
    expect(service.tasks()).toEqual([task]);
  });

  it('clears session data and ignores an old in-flight response', () => {
    service.list().subscribe();
    const old = http.expectOne('/api/tasks');
    service.clearCache();
    old.flush({ tasks: [task] });
    expect(service.tasks()).toEqual([]);
    service.list().subscribe();
    http.expectOne('/api/tasks').flush({ tasks: [] });
    expect(service.tasks()).toEqual([]);
  });
});
