import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { forkJoin, map, Observable, of, switchMap } from 'rxjs';

export interface PokemonListItem {
  nationalNumber: number;
  name: string;
  types: string[];
  imageUrl: string;
}

export interface PokemonPage {
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  items: PokemonListItem[];
}

export interface PokemonStat {
  name: string;
  value: number;
}

export interface PokemonAbility {
  name: string;
  hidden: boolean;
}

export interface PokemonMove {
  name: string;
  level: number;
  type: string | null;
  power: number | null;
  damageClass: string | null;
}

export interface PokemonEncounter {
  locationArea: string;
  region: string;
  versionNames: string[];
  maxChance: number;
}

export interface TypeEffectiveness {
  type: string;
  multiplier: number;
}

export interface PokemonDetail {
  nationalNumber: number;
  name: string;
  types: string[];
  stats: PokemonStat[];
  abilities: PokemonAbility[];
  imageUrl: string;
  generation?: number | null;
  moves?: PokemonMove[];
  encounters?: PokemonEncounter[];
  effectiveness?: TypeEffectiveness[];
}

export type SyncState = 'IDLE' | 'RUNNING' | 'SUCCESS' | 'ERROR';

export interface SyncStatus {
  state: SyncState;
  finishedAt: string | null;
  message: string | null;
  importedCount: number | null;
}

@Injectable({ providedIn: 'root' })
export class PokemonApiService {
  private readonly http = inject(HttpClient);

  list(
    page: number,
    q: string,
    type: string,
    generations?: readonly number[] | null,
  ): Observable<PokemonPage> {
    if (generations == null || generations.length === 0) {
      return this.fetchPage(page, q, type, null);
    }
    if (generations.length === 1) {
      return this.fetchPage(page, q, type, generations[0]);
    }
    return this.fetchRange(page, q, type, generations);
  }

  private fetchPage(
    page: number,
    q: string,
    type: string,
    generation: number | null,
  ): Observable<PokemonPage> {
    let params = new HttpParams().set('page', page).set('q', q).set('type', type);
    if (generation != null) {
      params = params.set('generation', generation);
    }
    return this.http.get<PokemonPage>('/api/pokemon', { params });
  }

  /**
   * The catalog matches one generation per request. A selector that covers
   * several generations is assembled here, in national-number order, using
   * each response's page size and total.
   */
  private fetchRange(
    page: number,
    q: string,
    type: string,
    generations: readonly number[],
  ): Observable<PokemonPage> {
    return forkJoin(generations.map((generation) => this.fetchPage(0, q, type, generation))).pipe(
      switchMap((heads) => {
        const size = pageSize(heads);
        const totals = heads.map((head) => head.totalElements);
        const totalElements = totals.reduce((sum, count) => sum + count, 0);
        const totalPages = totalElements === 0 ? 0 : Math.ceil(totalElements / size);
        const start = page * size;
        if (start >= totalElements) {
          return of({ page, size, totalElements, totalPages, items: [] });
        }
        const end = Math.min(start + size, totalElements);
        const extras = slotsToFetch(totals, size, start, end);
        const assembled = (pages: PokemonPage[]) =>
          mergeWindow(
            page,
            size,
            totalElements,
            totalPages,
            heads,
            extras,
            pages,
            totals,
            start,
            end,
          );
        if (extras.length === 0) {
          return of(assembled([]));
        }
        return forkJoin(
          extras.map((slot) =>
            this.fetchPage(slot.page, q, type, generations[slot.generationIndex]),
          ),
        ).pipe(map((pages) => assembled(pages)));
      }),
    );
  }

  detail(nationalNumber: number): Observable<PokemonDetail> {
    return this.http.get<PokemonDetail>(`/api/pokemon/${nationalNumber}`);
  }

  imageUrl(nationalNumber: number): string {
    return `/api/pokemon/${nationalNumber}/image`;
  }

  types(): Observable<string[]> {
    return this.http.get<string[]>('/api/pokemon/types');
  }

  syncStatus(): Observable<SyncStatus> {
    return this.http.get<SyncStatus>('/api/sync');
  }

  triggerSync(limit?: string | null): Observable<SyncStatus> {
    let params = new HttpParams();
    if (limit != null && limit !== '') {
      params = params.set('limit', limit);
    }
    return this.http.post<SyncStatus>('/api/sync', null, { params });
  }
}

interface GenerationSlot {
  generationIndex: number;
  page: number;
}

function pageSize(heads: readonly PokemonPage[]): number {
  for (const head of heads) {
    if (head.size > 0) {
      return head.size;
    }
  }
  return 20;
}

function localBounds(cursor: number, count: number, start: number, end: number): [number, number] {
  return [Math.max(start, cursor) - cursor, Math.min(end, cursor + count) - cursor];
}

function slotsToFetch(
  totals: readonly number[],
  size: number,
  start: number,
  end: number,
): GenerationSlot[] {
  const slots: GenerationSlot[] = [];
  let cursor = 0;
  for (let generationIndex = 0; generationIndex < totals.length; generationIndex++) {
    const [localStart, localEnd] = localBounds(cursor, totals[generationIndex], start, end);
    if (localStart < localEnd) {
      const first = Math.floor(localStart / size);
      const last = Math.floor((localEnd - 1) / size);
      for (let pageNumber = Math.max(first, 1); pageNumber <= last; pageNumber++) {
        slots.push({ generationIndex, page: pageNumber });
      }
    }
    cursor += totals[generationIndex];
  }
  return slots;
}

function mergeWindow(
  page: number,
  size: number,
  totalElements: number,
  totalPages: number,
  heads: readonly PokemonPage[],
  slots: readonly GenerationSlot[],
  extraPages: readonly PokemonPage[],
  totals: readonly number[],
  start: number,
  end: number,
): PokemonPage {
  const extras = new Map<string, PokemonPage>();
  slots.forEach((slot, index) => {
    extras.set(`${slot.generationIndex}:${slot.page}`, extraPages[index]);
  });
  const items: PokemonListItem[] = [];
  let cursor = 0;
  for (let generationIndex = 0; generationIndex < totals.length; generationIndex++) {
    const [localStart, localEnd] = localBounds(cursor, totals[generationIndex], start, end);
    for (let local = localStart; local < localEnd; local++) {
      const localPage = Math.floor(local / size);
      const source =
        localPage === 0 ? heads[generationIndex] : extras.get(`${generationIndex}:${localPage}`);
      const item = source?.items[local % size];
      if (item != null) {
        items.push(item);
      }
    }
    cursor += totals[generationIndex];
  }
  return { page, size, totalElements, totalPages, items };
}
