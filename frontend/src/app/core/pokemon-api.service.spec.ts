import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { PokemonApiService, PokemonDetail, PokemonPage, SyncStatus } from './pokemon-api.service';

const running: SyncStatus = {
  state: 'RUNNING',
  finishedAt: null,
  message: null,
  importedCount: null,
};

describe('PokemonApiService', () => {
  let service: PokemonApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(PokemonApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('requests the catalog page with page, q and type', () => {
    const page: PokemonPage = {
      page: 0,
      size: 20,
      totalElements: 1,
      totalPages: 1,
      items: [
        {
          nationalNumber: 25,
          name: 'pikachu',
          types: ['electric'],
          imageUrl: '/api/pokemon/25/image',
        },
      ],
    };
    let body: PokemonPage | undefined;

    service.list(0, 'pika', 'electric').subscribe((value) => {
      body = value;
    });

    const req = http.expectOne(
      (request) => request.method === 'GET' && request.url === '/api/pokemon',
    );
    expect(req.request.urlWithParams).toBe('/api/pokemon?page=0&q=pika&type=electric');
    expect(req.request.params.has('generation')).toBe(false);
    req.flush(page);
    expect(body).toEqual(page);
  });

  it('sends generation only for a specific generation', () => {
    service.list(0, '', '', '5').subscribe();
    const filtered = http.expectOne(
      (request) => request.method === 'GET' && request.url === '/api/pokemon',
    );
    expect(filtered.request.urlWithParams).toBe('/api/pokemon?page=0&q=&type=&generation=5');
    filtered.flush({ page: 0, size: 20, totalElements: 0, totalPages: 0, items: [] });

    service.list(1, 'pika', 'electric', 'all').subscribe();
    const all = http.expectOne(
      (request) => request.method === 'GET' && request.url === '/api/pokemon',
    );
    expect(all.request.params.has('generation')).toBe(false);
    expect(all.request.params.get('page')).toBe('1');
    all.flush({ page: 1, size: 20, totalElements: 0, totalPages: 0, items: [] });
  });

  it('requests one pokemon by national number', () => {
    const detail: PokemonDetail = {
      nationalNumber: 25,
      name: 'pikachu',
      types: ['electric'],
      stats: [{ name: 'hp', value: 35 }],
      abilities: [{ name: 'static', hidden: false }],
      imageUrl: '/api/pokemon/25/image',
    };
    let body: PokemonDetail | undefined;

    service.detail(25).subscribe((value) => {
      body = value;
    });

    const req = http.expectOne(
      (request) => request.method === 'GET' && request.url === '/api/pokemon/25',
    );
    expect(req.request.urlWithParams).toBe('/api/pokemon/25');
    req.flush(detail);
    expect(body).toEqual(detail);
  });

  it('returns the local image path without an HTTP call', () => {
    expect(service.imageUrl(25)).toBe('/api/pokemon/25/image');
    http.expectNone(() => true);
  });

  it('requests the catalog types', () => {
    let body: string[] | undefined;

    service.types().subscribe((value) => {
      body = value;
    });

    const req = http.expectOne(
      (request) => request.method === 'GET' && request.url === '/api/pokemon/types',
    );
    expect(req.request.urlWithParams).toBe('/api/pokemon/types');
    req.flush(['electric', 'grass']);
    expect(body).toEqual(['electric', 'grass']);
  });

  it('requests the sync status', () => {
    const status: SyncStatus = {
      state: 'IDLE',
      finishedAt: null,
      message: null,
      importedCount: null,
    };
    let body: SyncStatus | undefined;

    service.syncStatus().subscribe((value) => {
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
      service.triggerSync(limit).subscribe((value) => {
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
      service.triggerSync(limit).subscribe();

      const req = http.expectOne(
        (request) => request.method === 'POST' && request.url === '/api/sync',
      );
      expect(req.request.params.has('limit')).toBe(false);
      expect(req.request.urlWithParams).toBe('/api/sync');
      req.flush(running);
    }
  });
});
