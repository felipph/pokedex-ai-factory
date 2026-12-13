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

/**
 * Generations the catalog must request for a selector id.
 * `null` means the whole catalog. Gen 5+ is the modern range 5–9 because the
 * API matches `generation` exactly and stores Unova through Paldea as 5–9.
 */
export function catalogGenerations(id: GenerationId): number[] | null {
  if (id === 'all') {
    return null;
  }
  if (id === '5') {
    return [5, 6, 7, 8, 9];
  }
  return [Number(id)];
}

const GENERATION_STORAGE_KEY = 'pokedex.generation';

function storedGeneration(): GenerationId {
  try {
    const value = localStorage.getItem(GENERATION_STORAGE_KEY);
    return value != null && isGenerationId(value) ? value : 'all';
  } catch {
    return 'all';
  }
}

function storeGeneration(value: GenerationId): void {
  try {
    localStorage.setItem(GENERATION_STORAGE_KEY, value);
  } catch {
    // Storage ausente ou bloqueado. A seleção em memória continua valendo.
  }
}

@Injectable({ providedIn: 'root' })
export class GenerationSelection {
  private readonly changes = new Subject<GenerationId>();

  /** Emits after a generation actually changes. The initial value is not replayed. */
  readonly changed$ = this.changes.asObservable();
  readonly current = signal<GenerationId>(storedGeneration());

  select(value: string): void {
    if (!isGenerationId(value) || value === this.current()) {
      return;
    }
    this.current.set(value);
    storeGeneration(value);
    this.changes.next(value);
  }
}
