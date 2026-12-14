import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { MoneyPipe } from '../../pipes/money.pipe';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DataTable } from '../../components/data-table/data-table';
import { TableSkeleton } from '../../components/data-table/table-skeleton';
import { CreateTask } from '../../components/create-task/create-task';
import { TasksService } from '../../services/tasks.service';

@Component({
  selector: 'app-tasks',
  imports: [DataTable, TableSkeleton, CreateTask, DatePipe, MoneyPipe],
  templateUrl: './tasks.html',
})
export class Tasks implements OnInit {
  private readonly service = inject(TasksService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly tasks = this.service.tasks;
  protected readonly loading = signal(false);
  protected readonly loaded = signal(false);
  protected readonly error = signal(false);
  protected readonly showCreateTask = signal(false);

  ngOnInit() {
    this.loadTasks();
  }

  protected onCreated() {
    this.error.set(false);
  }

  protected loadTasks() {
    if (this.loading()) return;
    this.loading.set(true);
    this.error.set(false);
    this.service
      .list()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.loaded.set(true);
          this.loading.set(false);
        },
        error: () => {
          this.error.set(true);
          this.loading.set(false);
        },
      });
  }
}
