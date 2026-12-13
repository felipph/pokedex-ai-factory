import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';

/** A sync watched by the panel reached SUCCESS. The listing subscribes here. */
@Injectable({ providedIn: 'root' })
export class SyncCatalogRefresh {
  private readonly refreshed = new Subject<void>();
  readonly refreshed$ = this.refreshed.asObservable();

  notify(): void {
    this.refreshed.next();
  }
}
