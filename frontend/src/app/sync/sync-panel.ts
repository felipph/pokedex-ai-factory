import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, Subscription, catchError, switchMap } from 'rxjs';
import { PokemonApiService, SyncStatus } from '../core/pokemon-api.service';
import { SyncActivity } from './sync-activity';
import { SyncCatalogRefresh } from './sync-catalog-refresh';
import { SYNC_STATUS_POLL } from './sync-status-poll';

type StatusSource = 'load' | 'trigger' | 'poll';

@Component({
  selector: 'app-sync-panel',
  templateUrl: './sync-panel.html',
  styleUrl: './sync-panel.css',
})
export class SyncPanel implements OnInit {
  private readonly api = inject(PokemonApiService);
  private readonly refresh = inject(SyncCatalogRefresh);
  private readonly activity = inject(SyncActivity);
  private readonly destroyRef = inject(DestroyRef);
  private readonly pollTicks = inject(SYNC_STATUS_POLL);
  private pollSub: Subscription | null = null;

  protected readonly status = signal<SyncStatus | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly limit = signal('');
  protected readonly submitting = signal(false);

  protected readonly syncDisabled = computed(
    () =>
      this.submitting() ||
      this.status()?.state === 'RUNNING' ||
      (this.status() === null && this.loadError() === null),
  );

  protected readonly limitDisabled = computed(
    () => this.submitting() || this.status()?.state === 'RUNNING',
  );

  protected readonly finishedAtLabel = computed(() => formatFinishedAt(this.status()?.finishedAt));

  protected readonly importedLabel = computed(() =>
    importedCountLabel(this.status()?.importedCount),
  );

  ngOnInit(): void {
    this.destroyRef.onDestroy(() => this.activity.setRunning(false));
    this.api
      .syncStatus()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (status) => this.applyStatus(status, 'load'),
        error: (error: unknown) => {
          this.loadError.set(
            messageFrom(error, 'Não foi possível consultar o status da sincronização.'),
          );
        },
      });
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
    this.actionError.set(null);
    this.api
      .triggerSync(this.limit())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (status) => {
          this.submitting.set(false);
          this.applyStatus(status, 'trigger');
        },
        error: (error: unknown) => {
          this.submitting.set(false);
          this.actionError.set(messageFrom(error, 'Não foi possível iniciar a sincronização.'));
        },
      });
  }

  private applyStatus(status: SyncStatus, source: StatusSource): void {
    const previous = this.status();
    this.status.set(status);
    this.loadError.set(null);
    if (source !== 'load') {
      this.actionError.set(null);
    }
    if (status.state === 'SUCCESS' && source !== 'load' && previous?.state !== 'SUCCESS') {
      this.refresh.notify();
    }
    if (status.state === 'RUNNING') {
      this.startPolling();
    } else {
      this.stopPolling();
    }
    this.activity.setRunning(status.state === 'RUNNING');
  }

  private startPolling(): void {
    if (this.pollSub) {
      return;
    }
    this.pollSub = this.pollTicks
      .pipe(
        switchMap(() =>
          this.api.syncStatus().pipe(
            catchError((error: unknown) => {
              this.actionError.set(
                messageFrom(error, 'Não foi possível consultar o status da sincronização.'),
              );
              return EMPTY;
            }),
          ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((status) => this.applyStatus(status, 'poll'));
  }

  private stopPolling(): void {
    this.pollSub?.unsubscribe();
    this.pollSub = null;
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

function messageFrom(error: unknown, fallback: string): string {
  if (error instanceof HttpErrorResponse) {
    const body: unknown = error.error;
    if (typeof body === 'object' && body !== null && 'message' in body) {
      const message = (body as { message: unknown }).message;
      if (typeof message === 'string' && message.trim() !== '') {
        return message;
      }
    }
  }
  return fallback;
}
