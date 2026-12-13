import { Component, computed, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { GenerationSelect } from './core/generation/generation-select';
import { GenerationSelection } from './core/generation/generation';
import { SyncIndicator } from './core/sync/sync-indicator';
import { SyncStatusStore } from './core/sync/sync-status.store';

@Component({
  imports: [RouterOutlet, GenerationSelect, SyncIndicator],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  private readonly generations = inject(GenerationSelection);
  private readonly store = inject(SyncStatusStore);

  protected readonly dataGen = computed(() => {
    const id = this.generations.current();
    return id === 'all' ? null : id;
  });

  protected readonly syncing = this.store.running;

  constructor() {
    this.store.load();
  }
}
