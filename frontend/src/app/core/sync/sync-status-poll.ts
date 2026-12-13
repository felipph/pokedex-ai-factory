import { InjectionToken } from '@angular/core';
import { Observable, timer } from 'rxjs';

export const SYNC_POLL_INTERVAL_MS = 2000;

export const SYNC_STATUS_POLL = new InjectionToken<Observable<number>>('SYNC_STATUS_POLL', {
  providedIn: 'root',
  factory: () => timer(SYNC_POLL_INTERVAL_MS, SYNC_POLL_INTERVAL_MS),
});
