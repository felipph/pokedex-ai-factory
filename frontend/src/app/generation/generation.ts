import { Injectable, signal } from '@angular/core';
import { Subject } from 'rxjs';

export const GENERATIONS = [
  { id: 'all', label: 'Todas' },
  { id: '1', label: 'Gen 1 Kanto' },
  { id: '2', label: 'Gen 2 Johto' },
  { id: '3', label: 'Gen 3 Hoenn' },
  { id: '4', label: 'Gen 4 Sinnoh' },
  { id: '5', label: 'Gen 5+ Unova/Moderna' },
] as const;

export type GenerationId = (typeof GENERATIONS)[number]['id'];

export function isGenerationId(value: string): value is GenerationId {
  return GENERATIONS.some((generation) => generation.id === value);
}

@Injectable({ providedIn: 'root' })
export class GenerationSelection {
  private readonly changes = new Subject<GenerationId>();

  /** Emits after a generation actually changes. The initial value is not replayed. */
  readonly changed$ = this.changes.asObservable();
  readonly current = signal<GenerationId>('all');

  select(value: string): void {
    if (!isGenerationId(value) || value === this.current()) {
      return;
    }
    this.current.set(value);
    this.changes.next(value);
  }
}
