import { Component, computed, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { GenerationSelect } from './core/generation/generation-select';
import { GenerationSelection } from './core/generation/generation';
import { SyncActivity } from './core/sync/sync-activity';
import { SyncPanel } from './features/sync/sync-panel';

@Component({
  imports: [RouterOutlet, SyncPanel, GenerationSelect],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  private readonly generations = inject(GenerationSelection);
  private readonly activity = inject(SyncActivity);

  protected readonly dataGen = computed(() => {
    const id = this.generations.current();
    return id === 'all' ? null : id;
  });

  protected readonly syncing = this.activity.running;
}
