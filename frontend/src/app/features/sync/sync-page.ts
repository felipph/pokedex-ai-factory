import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SYNC_PHASE_LABELS } from '../../core/sync/sync-phase';
import { SyncStatusStore, syncFailureMessage } from '../../core/sync/sync-status.store';

@Component({
  selector: 'app-sync-page',
  templateUrl: './sync-page.html',
  styleUrl: './sync-page.css',
})
export class SyncPage {
  private readonly store = inject(SyncStatusStore);
  private readonly destroyRef = inject(DestroyRef);
  private readonly startError = signal<string | null>(null);

  protected readonly status = this.store.status;
  protected readonly loadError = this.store.loadError;
  protected readonly percent = this.store.percent;
  protected readonly limit = signal('');
  protected readonly submitting = signal(false);

  protected readonly actionError = computed(() => this.startError() ?? this.store.pollError());

  protected readonly phaseLabel = computed(() => {
    const phase = this.store.status()?.phase;
    return phase == null ? null : SYNC_PHASE_LABELS[phase];
  });

  protected readonly progressText = computed(() => {
    const current = this.store.status();
    const percent = this.store.percent();
    if (current == null || percent === null) {
      return null;
    }
    return `${percent}% (${current.processed} de ${current.total})`;
  });

  protected readonly syncDisabled = computed(
    () =>
      this.submitting() ||
      this.store.running() ||
      (this.store.status() === null && this.store.loadError() === null),
  );

  protected readonly limitDisabled = computed(() => this.submitting() || this.store.running());

  protected readonly finishedAtLabel = computed(() =>
    formatFinishedAt(this.store.status()?.finishedAt),
  );

  protected readonly importedLabel = computed(() =>
    importedCountLabel(this.store.status()?.importedCount),
  );

  constructor() {
    this.store.load();
  }

  protected onLimit(event: Event): void {
    this.limit.set((event.target as HTMLInputElement).value);
  }

  protected onSubmit(event: Event): void {
    event.preventDefault();
    if (this.syncDisabled()) {
      return;
    }

    this.submitting.set(true);
    this.startError.set(null);
    this.store
      .start(this.limit())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => this.submitting.set(false),
        error: (error: unknown) => {
          this.submitting.set(false);
          this.startError.set(
            syncFailureMessage(error, 'Não foi possível iniciar a sincronização.'),
          );
        },
      });
  }
}

function formatFinishedAt(iso: string | null | undefined): string {
  if (!iso) {
    return '';
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return date.toLocaleString('pt-BR');
}

function importedCountLabel(count: number | null | undefined): string | null {
  if (count === null || count === undefined) {
    return null;
  }
  return count === 1 ? '1 Pokémon importado.' : `${count} Pokémon importados.`;
}
