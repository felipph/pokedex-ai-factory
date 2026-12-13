import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { syncStatus } from '../../../testing/sync-fixtures';
import { SyncApiService } from './sync-api.service';
import { SyncStatus } from './sync.models';

const running = syncStatus({ state: 'RUNNING' });

describe('SyncApiService', () => {
  let service: SyncApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(SyncApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('requests the sync status', () => {
    const status: SyncStatus = syncStatus();
    let body: SyncStatus | undefined;

    service.status().subscribe((value) => {
      body = value;
    });

    const req = http.expectOne(
      (request) => request.method === 'GET' && request.url === '/api/sync',
    );
    expect(req.request.urlWithParams).toBe('/api/sync');
    req.flush(status);
    expect(body).toEqual(status);
  });

  it('posts /api/sync with the limit text when the field is filled', () => {
    for (const limit of ['151', 'all']) {
      let body: SyncStatus | undefined;
      service.trigger(limit).subscribe((value) => {
        body = value;
      });

      const req = http.expectOne(
        (request) => request.method === 'POST' && request.url === '/api/sync',
      );
      expect(req.request.body).toBeNull();
      expect(req.request.urlWithParams).toBe(`/api/sync?limit=${limit}`);
      req.flush(running);
      expect(body).toEqual(running);
    }
  });

  it('omits limit on POST /api/sync when the field is empty', () => {
    for (const limit of [undefined, null, '']) {
      service.trigger(limit).subscribe();

      const req = http.expectOne(
        (request) => request.method === 'POST' && request.url === '/api/sync',
      );
      expect(req.request.params.has('limit')).toBe(false);
      expect(req.request.urlWithParams).toBe('/api/sync');
      req.flush(running);
    }
  });
});
