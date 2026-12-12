import { Component, DestroyRef, inject, input, linkedSignal, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { localDateTime } from '../../local-date-time';
import { TimeEntry, TimeEntriesService } from '../../services/time-entries.service';
import { Input } from '../input/input';
import { Modal } from '../modal/modal';

@Component({
  selector: 'app-edit-timer-start',
  imports: [Input, Modal],
  templateUrl: './edit-timer-start.html',
})
export class EditTimerStart {
  readonly entry = input.required<TimeEntry>();
  readonly startPreview = output<string>();
  readonly saved = output<TimeEntry>();
  readonly dismissed = output<void>();
  private readonly entries = inject(TimeEntriesService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly draft = linkedSignal(() => localDateTime(this.entry().startedAt));
  protected readonly saving = signal(false);
  protected readonly error = signal('');

  protected save() {
    if (this.saving()) return;
    const entry = this.entry();
    const value = this.draft();
    if (value === localDateTime(entry.startedAt)) {
      this.dismissed.emit();
      return;
    }
    const start = Date.parse(value);
    if (!Number.isFinite(start) || start > Date.now()) {
      this.error.set('enter a valid start time that is not in the future.');
      return;
    }

    const startedAt = new Date(start).toISOString();
    this.error.set('');
    this.saving.set(true);
    this.startPreview.emit(startedAt);
    this.entries
      .update(entry.id, { startedAt })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ timeEntry }) => {
          this.saved.emit(timeEntry);
          this.dismissed.emit();
        },
        error: () => {
          this.startPreview.emit(entry.startedAt);
          this.saving.set(false);
          this.error.set('unable to save the start time. please try again.');
        },
      });
  }
}
