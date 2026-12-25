import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { MoneyPipe } from '../../pipes/money.pipe';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DataTable } from '../../components/data-table/data-table';
import { TablePagination } from '../../components/data-table/table-pagination';
import { TableSkeleton } from '../../components/data-table/table-skeleton';
import { CreateTask } from '../../components/create-task/create-task';
import { TasksService } from '../../services/tasks.service';

@Component({
  selector: 'app-tasks',
  imports: [DataTable, TablePagination, TableSkeleton, CreateTask, DatePipe, MoneyPipe],
  templateUrl: './tasks.html',
})
export class Tasks implements OnInit {
  private readonly service = inject(TasksService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly pageSize = 10;
  protected readonly page = signal(1);
  protected readonly visibleTasks = computed(() => {
    const start = (this.page() - 1) * this.pageSize;
    return this.service.tasks().slice(start, start + this.pageSize);
  });
  protected readonly hasMore = computed(
    () => this.page() * this.pageSize < this.service.tasks().length,
  );
  protected readonly loading = signal(false);
  protected readonly loaded = signal(false);
  protected readonly error = signal(false);
  protected readonly showCreateTask = signal(false);

  ngOnInit() {
    this.loadTasks();
  }

  protected onCreated() {
    this.error.set(false);
    this.page.set(1);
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
