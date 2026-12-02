import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of, Subject, tap } from 'rxjs';
import { describe, it, expect, vi } from 'vitest';
import { TimeTracker } from './time-tracker';
import { Task, TasksService } from '../../services/tasks.service';
import { TimeEntriesService } from '../../services/time-entries.service';

describe('TimeTracker task picker', () => {
  it('preloads tasks, uses a maximum height and does not refetch when reopened', () => {
    const response = new Subject<{ tasks: Task[] }>();
    const tasks = signal<Task[]>([]);
    const list = vi.fn(() => response.pipe(tap((result) => tasks.set(result.tasks))));
    TestBed.configureTestingModule({
      imports: [TimeTracker],
      providers: [
        { provide: TasksService, useValue: { list, tasks } },
        { provide: TimeEntriesService, useValue: { active: () => of({ timeEntry: null }) } },
      ],
    });
    const fixture = TestBed.createComponent(TimeTracker);
    fixture.detectChanges();
    expect(list).toHaveBeenCalledTimes(1);
    expect(fixture.nativeElement.querySelector('#available-tasks')).toBeNull();
    fixture.componentInstance['open']();
    fixture.detectChanges();
    const picker = fixture.nativeElement.querySelector('#available-tasks');
    expect(picker.querySelector('.max-h-36')).not.toBeNull();
    expect(picker.querySelector('.h-36')).toBeNull();
    expect(picker.querySelectorAll('[aria-hidden="true"] .min-h-11')).toHaveLength(3);
    response.next({ tasks: [{ id: 'task', title: 'Website', client: 'Acme' } as Task] });
    fixture.detectChanges();
    expect(picker.textContent).toContain('Website');

    fixture.componentInstance['expanded'].set(false);
    fixture.detectChanges();
    fixture.componentInstance['open']();
    fixture.detectChanges();
    expect(list).toHaveBeenCalledTimes(1);
    expect(fixture.nativeElement.querySelector('#available-tasks').textContent).toContain('Website');

    tasks.update((current) => [{ id: 'new', title: 'New task', client: 'Acme' } as Task, ...current]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#available-tasks').textContent).toContain('New task');
  });
});
