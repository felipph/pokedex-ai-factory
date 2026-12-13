import { HttpErrorResponse } from '@angular/common/http';
import { DestroyRef, Injectable, Signal, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, Observable, Subscription, catchError, switchMap, tap } from 'rxjs';
import { SyncApiService } from '../api/sync-api.service';
import { SyncStatus } from '../api/sync.models';
import { progressPercent } from './sync-phase';
import { SyncCatalogRefresh } from './sync-catalog-refresh';
import { SYNC_STATUS_POLL } from './sync-status-poll';

type StatusSource = 'load' | 'trigger' | 'poll';

@Injectable({ providedIn: 'root' })
export class SyncStatusStore {
  private readonly api = inject(SyncApiService);
  private readonly refresh = inject(SyncCatalogRefresh);
  private readonly destroyRef = inject(DestroyRef);
  private readonly pollTicks = inject(SYNC_STATUS_POLL);

  private readonly statusState = signal<SyncStatus | null>(null);
  private readonly loadErrorState = signal<string | null>(null);
  private readonly pollErrorState = signal<string | null>(null);
  private pollSub: Subscription | null = null;
  private loadStarted = false;

  readonly status: Signal<SyncStatus | null> = this.statusState.asReadonly();
  readonly loadError: Signal<string | null> = this.loadErrorState.asReadonly();
  readonly pollError: Signal<string | null> = this.pollErrorState.asReadonly();
  readonly running = computed(() => this.statusState()?.state === 'RUNNING');
  readonly percent = computed(() => progressPercent(this.statusState()));

  /** Idempotent: the first call issues one GET and starts polling when the sync is RUNNING. */
  load(): void {
    if (this.loadStarted) {
      return;
    }
    this.loadStarted = true;
    this.api
      .status()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (status) => this.applyStatus(status, 'load'),
        error: (error: unknown) => {
          this.loadErrorState.set(
            syncFailureMessage(error, 'Não foi possível consultar o status da sincronização.'),
          );
        },
      });
  }

  /** POST /api/sync. Applies the next status; errors propagate to the caller. */
  start(limit: string): Observable<SyncStatus> {
    return this.api.trigger(limit).pipe(tap((status) => this.applyStatus(status, 'trigger')));
  }

  private applyStatus(status: SyncStatus, source: StatusSource): void {
    const previous = this.statusState();
    this.statusState.set(status);
    this.loadErrorState.set(null);
    if (source !== 'load') {
      this.pollErrorState.set(null);
    }
    if (status.state === 'SUCCESS' && source !== 'load' && previous?.state !== 'SUCCESS') {
      this.refresh.notify();
    }
    if (status.state === 'RUNNING') {
      this.startPolling();
    } else {
      this.stopPolling();
    }
  }

  private startPolling(): void {
    if (this.pollSub) {
      return;
    }
    this.pollSub = this.pollTicks
      .pipe(
        switchMap(() =>
          this.api.status().pipe(
            catchError((error: unknown) => {
              this.pollErrorState.set(
                syncFailureMessage(error, 'Não foi possível consultar o status da sincronização.'),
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

export function syncFailureMessage(error: unknown, fallback: string): string {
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
