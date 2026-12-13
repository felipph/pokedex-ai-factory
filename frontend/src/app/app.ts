import { Component, computed, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { GenerationSelect } from './core/generation/generation-select';
import { GenerationSelection } from './core/generation/generation';
import { DexPad } from './core/layout/dex-pad';
import { MainMenu } from './core/layout/main-menu';
import { DexControls } from './core/navigation/dex-controls.service';
import { DexHistory } from './core/navigation/dex-history.service';
import { styleFor } from './core/style/dex-style';
import { SyncIndicator } from './core/sync/sync-indicator';
import { SyncStatusStore } from './core/sync/sync-status.store';

@Component({
  imports: [RouterOutlet, GenerationSelect, SyncIndicator, MainMenu, DexPad],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  private readonly generations = inject(GenerationSelection);
  private readonly store = inject(SyncStatusStore);
  private readonly controls = inject(DexControls);

  protected readonly dataGen = computed(() => {
    const id = this.generations.current();
    return id === 'all' ? null : id;
  });

  protected readonly dataStyle = computed(() => styleFor(this.generations.current()));

  protected readonly syncing = this.store.running;

  constructor() {
    inject(DexHistory);
    this.controls.listen();
    this.store.load();
  }
}
