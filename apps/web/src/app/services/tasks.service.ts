import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { finalize, Observable, of, shareReplay, tap } from 'rxjs';
import { API_URL } from '../api.config';

export interface Task {
  id: string;
  userId: string;
  client: string;
  hourlyRate: string;
  currency: string;
  title: string;
  description: string | null;
  status: 'pending' | 'in_progress' | 'done';
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

@Injectable({ providedIn: 'root' })
export class TasksService {
  private readonly http = inject(HttpClient);
  private readonly url = `${inject(API_URL)}/tasks`;
  private readonly cachedTasks = signal<Task[]>([]);
  readonly tasks = this.cachedTasks.asReadonly();
  private loaded = false;
  private generation = 0;
  private pending?: Observable<{ tasks: Task[] }>;

  list() {
    if (this.loaded) return of({ tasks: this.tasks() });
    if (this.pending) return this.pending;
    const generation = this.generation;
    this.pending = this.http.get<{ tasks: Task[] }>(this.url, { withCredentials: true }).pipe(
      tap(({ tasks }) => {
        if (generation !== this.generation) return;
        // Keep tasks created while the initial request was in flight.
        const current = this.tasks();
        const ids = new Set(current.map((task) => task.id));
        this.cachedTasks.set([...current, ...tasks.filter((task) => !ids.has(task.id))]);
        this.loaded = true;
      }),
      finalize(() => {
        if (generation === this.generation) this.pending = undefined;
      }),
      shareReplay({ bufferSize: 1, refCount: true }),
    );
    return this.pending;
  }

  clearCache() {
    this.generation++;
    this.cachedTasks.set([]);
    this.loaded = false;
    this.pending = undefined;
  }

  create(input: {
    client: string;
    title: string;
    description?: string;
    hourlyRate: string;
    currency: string;
  }) {
    const generation = this.generation;
    return this.http.post<{ task: Task }>(this.url, input, { withCredentials: true }).pipe(
      tap(({ task }) => {
        if (generation !== this.generation) return;
        this.cachedTasks.update((tasks) => [task, ...tasks.filter((item) => item.id !== task.id)]);
      }),
    );
  }
}
