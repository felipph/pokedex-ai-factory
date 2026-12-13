import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SyncStatusStore } from './sync-status.store';

@Component({
  selector: 'app-sync-indicator',
  imports: [RouterLink],
  templateUrl: './sync-indicator.html',
  styleUrl: './sync-indicator.css',
})
export class SyncIndicator {
  private readonly store = inject(SyncStatusStore);

  protected readonly running = this.store.running;
}
