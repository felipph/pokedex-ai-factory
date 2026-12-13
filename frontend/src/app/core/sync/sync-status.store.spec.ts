import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { syncStatus } from '../../../testing/sync-fixtures';
import { SyncCatalogRefresh } from './sync-catalog-refresh';
import { SYNC_STATUS_POLL } from './sync-status-poll';
import { SyncStatusStore } from './sync-status.store';

const running = syncStatus({
  state: 'RUNNING',
  phase: 'FETCHING_POKEMON',
  processed: 0,
  total: 20,
});
const success = syncStatus({
  state: 'SUCCESS',
  finishedAt: '2026-06-01T15:30:00.000Z',
  importedCount: 20,
});

describe('SyncStatusStore', () => {
  let poll: Subject<number>;
  let http: HttpTestingController;
  let store: SyncStatusStore;
  let notices: number;

  beforeEach(() => {
    poll = new Subject<number>();
    notices = 0;
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: SYNC_STATUS_POLL, useValue: poll },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    store = TestBed.inject(SyncStatusStore);
    TestBed.inject(SyncCatalogRefresh).refreshed$.subscribe(() => notices++);
  });

  afterEach(() => {
    http.verify();
  });

  function statusGet() {
    return http.expectOne((request) => request.method === 'GET' && request.url === '/api/sync');
  }

  it('starts polling when load returns RUNNING and the percent follows each poll', () => {
    store.load();
    statusGet().flush(running);
    expect(store.running()).toBe(true);
    expect(store.percent()).toBe(0);
    expect(notices).toBe(0);

    poll.next(0);
    statusGet().flush({ ...running, processed: 5 });
    expect(store.percent()).toBe(25);
    expect(store.running()).toBe(true);

    poll.next(1);
    statusGet().flush({ ...running, phase: 'PUBLISHING', processed: 30, total: 20 });
    expect(store.percent()).toBe(100);
  });

  it('notifies the catalog refresh once when a poll reaches SUCCESS', () => {
    store.load();
    statusGet().flush(running);
    expect(notices).toBe(0);

    poll.next(0);
    statusGet().flush(success);
    expect(notices).toBe(1);
    expect(store.running()).toBe(false);
    expect(store.percent()).toBeNull();

    poll.next(1);
    http.expectNone((request) => request.method === 'GET' && request.url === '/api/sync');
    expect(notices).toBe(1);
  });

  it('does not notify when the loaded status is already SUCCESS', () => {
    store.load();
    statusGet().flush(success);

    expect(notices).toBe(0);
    expect(store.running()).toBe(false);
    poll.next(0);
    http.expectNone((request) => request.method === 'GET' && request.url === '/api/sync');
  });

  it('stops polling when the status becomes ERROR', () => {
    store.load();
    statusGet().flush(running);

    poll.next(0);
    statusGet().flush(syncStatus({ state: 'ERROR', message: 'Sincronização interrompida.' }));

    expect(store.running()).toBe(false);
    expect(store.status()?.message).toBe('Sincronização interrompida.');
    poll.next(1);
    http.expectNone((request) => request.method === 'GET' && request.url === '/api/sync');
  });

  it('issues a single GET when load is called twice', () => {
    store.load();
    store.load();

    const requests = http.match(
      (request) => request.method === 'GET' && request.url === '/api/sync',
    );
    expect(requests).toHaveLength(1);
    requests[0].flush(syncStatus());
    expect(store.status()?.state).toBe('IDLE');
  });

  it('propagates the start error and leaves the previous status in place', () => {
    store.load();
    statusGet().flush(syncStatus());

    let error: unknown;
    store.start('0').subscribe({
      error: (value: unknown) => {
        error = value;
      },
    });
    const post = http.expectOne(
      (request) => request.method === 'POST' && request.url === '/api/sync',
    );
    expect(post.request.params.get('limit')).toBe('0');
    post.flush(
      { message: 'Limite inválido. Use um inteiro positivo ou all.' },
      { status: 400, statusText: 'Bad Request' },
    );

    expect(error).toBeInstanceOf(HttpErrorResponse);
    expect(store.status()?.state).toBe('IDLE');
    expect(notices).toBe(0);
  });

  it('keeps polling after a failed poll and records the backend message', () => {
    store.load();
    statusGet().flush(running);

    poll.next(0);
    statusGet().flush(
      { message: 'Falha ao consultar.' },
      { status: 500, statusText: 'Server Error' },
    );

    expect(store.pollError()).toBe('Falha ao consultar.');
    expect(store.running()).toBe(true);

    poll.next(1);
    statusGet().flush(success);
    expect(store.pollError()).toBeNull();
    expect(notices).toBe(1);
  });

  it('stores the load failure without a status', () => {
    store.load();
    statusGet().flush('nope', { status: 500, statusText: 'Server Error' });

    expect(store.status()).toBeNull();
    expect(store.loadError()).toBe('Não foi possível consultar o status da sincronização.');
    expect(store.running()).toBe(false);
  });
});
