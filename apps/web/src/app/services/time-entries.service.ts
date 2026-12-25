import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { API_URL } from '../api.config';
import { filter, Subject, tap } from 'rxjs';

export interface TimeEntry {
  id: string;
  taskId: string;
  description: string | null;
  startedAt: string;
  endedAt: string | null;
  hourlyRate: string;
  currency: string;
  amount: string | null;
  taskTitle?: string | null;
  client?: string;
}

export interface UpdateTimeEntry {
  description?: string | null;
  taskId?: string;
  startedAt?: string;
  endedAt?: string;
}
export interface CreateTimeEntry {
  taskId: string;
  description?: string | null;
  startedAt: string;
  endedAt: string;
}

export type TimeEntryChange =
  | 'started'
  | 'stopped'
  | 'created'
  | 'updated'
  | 'deleted'
  | 'active-updated';

@Injectable({ providedIn: 'root' })
export class TimeEntriesService {
  private readonly updates = new Subject<TimeEntryChange>();
  readonly changes = this.updates.asObservable();
  readonly completedChanges = this.changes.pipe(
    filter((change) => change !== 'started' && change !== 'active-updated'),
  );
  private readonly http = inject(HttpClient);
  private readonly apiUrl = inject(API_URL);

  history(page = 1) {
    return this.http.get<{
      timeEntries: TimeEntry[];
      pagination: { page: number; limit: number; hasMore: boolean };
    }>(`${this.apiUrl}/time-entries`, {
      withCredentials: true,
      params: { page, limit: 10 },
    });
  }

  active() {
    return this.http.get<{ timeEntry: TimeEntry | null }>(`${this.apiUrl}/timer`, {
      withCredentials: true,
    });
  }

  update(id: string, input: UpdateTimeEntry) {
    return this.http
      .patch<{ timeEntry: TimeEntry }>(`${this.apiUrl}/time-entries/${id}`, input, {
        withCredentials: true,
      })
      .pipe(
        tap(({ timeEntry }) =>
          this.updates.next(timeEntry.endedAt === null ? 'active-updated' : 'updated'),
        ),
      );
  }

  create(input: CreateTimeEntry) {
    return this.http
      .post<{ timeEntry: TimeEntry }>(`${this.apiUrl}/time-entries`, input, {
        withCredentials: true,
      })
      .pipe(tap(() => this.updates.next('created')));
  }

  remove(id: string) {
    return this.http
      .delete<void>(`${this.apiUrl}/time-entries/${id}`, {
        withCredentials: true,
      })
      .pipe(tap(() => this.updates.next('deleted')));
  }

  start(input: { taskId: string; description?: string }) {
    return this.http
      .post<{ timeEntry: TimeEntry }>(`${this.apiUrl}/timer/start`, input, {
        withCredentials: true,
      })
      .pipe(tap(() => this.updates.next('started')));
  }

  stop() {
    return this.http
      .post<{ timeEntry: TimeEntry }>(
        `${this.apiUrl}/timer/stop`,
        {},
        {
          withCredentials: true,
        },
      )
      .pipe(tap(() => this.updates.next('stopped')));
  }
}
