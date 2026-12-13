import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { SyncStatus } from './sync.models';

@Injectable({ providedIn: 'root' })
export class SyncApiService {
  private readonly http = inject(HttpClient);

  status(): Observable<SyncStatus> {
    return this.http.get<SyncStatus>('/api/sync');
  }

  trigger(limit?: string | null): Observable<SyncStatus> {
    let params = new HttpParams();
    if (limit != null && limit !== '') {
      params = params.set('limit', limit);
    }
    return this.http.post<SyncStatus>('/api/sync', null, { params });
  }
}
