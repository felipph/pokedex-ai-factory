import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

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

export interface PokemonDetail {
  nationalNumber: number;
  name: string;
  types: string[];
  stats: PokemonStat[];
  abilities: PokemonAbility[];
  imageUrl: string;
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

  list(page: number, q: string, type: string, generation?: string | null): Observable<PokemonPage> {
    let params = new HttpParams().set('page', page).set('q', q).set('type', type);
    if (generation != null && generation !== '' && generation !== 'all') {
      params = params.set('generation', generation);
    }
    return this.http.get<PokemonPage>('/api/pokemon', { params });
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
