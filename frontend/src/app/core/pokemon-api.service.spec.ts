import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { PokemonApiService, PokemonDetail, PokemonPage, SyncStatus } from './pokemon-api.service';

function entry(nationalNumber: number, name: string): PokemonPage['items'][number] {
  return {
    nationalNumber,
    name,
    types: ['grass'],
    imageUrl: `/api/pokemon/${nationalNumber}/image`,
  };
}

function slice(page: number, totalElements: number, items: PokemonPage['items']): PokemonPage {
  return { page, size: 2, totalElements, totalPages: Math.ceil(totalElements / 2), items };
}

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

  function flushGenerations(
    rows: { generation: string; totalElements: number; items: PokemonPage['items'] }[],
    q = '',
    type = '',
  ): string[] {
    const generations: string[] = [];
    for (const row of rows) {
      const request = http.expectOne(
        (candidate) =>
          candidate.params.get('generation') === row.generation &&
          candidate.params.get('page') === '0' &&
          candidate.params.get('q') === q &&
          candidate.params.get('type') === type,
      );
      generations.push(row.generation);
      request.flush({
        page: 0,
        size: 2,
        totalElements: row.totalElements,
        totalPages: row.totalElements === 0 ? 0 : Math.ceil(row.totalElements / 2),
        items: row.items,
      });
    }
    return generations;
  }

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
    service.list(0, '', '', [4]).subscribe();
    const filtered = http.expectOne(
      (request) => request.method === 'GET' && request.url === '/api/pokemon',
    );
    expect(filtered.request.urlWithParams).toBe('/api/pokemon?page=0&q=&type=&generation=4');
    filtered.flush({ page: 0, size: 20, totalElements: 0, totalPages: 0, items: [] });

    service.list(1, 'pika', 'electric', null).subscribe();
    const all = http.expectOne(
      (request) => request.method === 'GET' && request.url === '/api/pokemon',
    );
    expect(all.request.params.has('generation')).toBe(false);
    expect(all.request.params.get('page')).toBe('1');
    all.flush({ page: 1, size: 20, totalElements: 0, totalPages: 0, items: [] });

    service.list(0, '', '', []).subscribe();
    const empty = http.expectOne(
      (request) => request.method === 'GET' && request.url === '/api/pokemon',
    );
    expect(empty.request.params.has('generation')).toBe(false);
    empty.flush({ page: 0, size: 20, totalElements: 0, totalPages: 0, items: [] });
  });

  it('merges generations 5 through 9 and keeps later pages reachable', () => {
    const snivy = entry(495, 'snivy');
    const servine = entry(496, 'servine');
    const serperior = entry(497, 'serperior');
    const chespin = entry(650, 'chespin');
    const quilladin = entry(651, 'quilladin');
    const chesnaught = entry(652, 'chesnaught');
    let first: PokemonPage | undefined;
    let middle: PokemonPage | undefined;
    let second: PokemonPage | undefined;

    service.list(0, 'saur', 'grass', [5, 6, 7]).subscribe((value) => {
      first = value;
    });
    const heads = flushGenerations(
      [
        { generation: '5', totalElements: 3, items: [snivy, servine] },
        { generation: '6', totalElements: 4, items: [chespin, quilladin] },
        { generation: '7', totalElements: 0, items: [] },
      ],
      'saur',
      'grass',
    );
    expect(heads).toEqual(['5', '6', '7']);
    expect(first).toEqual({
      page: 0,
      size: 2,
      totalElements: 7,
      totalPages: 4,
      items: [snivy, servine],
    });

    service.list(1, 'saur', 'grass', [5, 6, 7]).subscribe((value) => {
      middle = value;
    });
    flushGenerations(
      [
        { generation: '5', totalElements: 3, items: [snivy, servine] },
        { generation: '6', totalElements: 4, items: [chespin, quilladin] },
        { generation: '7', totalElements: 0, items: [] },
      ],
      'saur',
      'grass',
    );
    const tail = http.expectOne(
      (request) =>
        request.params.get('generation') === '5' &&
        request.params.get('page') === '1' &&
        request.params.get('q') === 'saur',
    );
    tail.flush(slice(1, 3, [serperior]));
    expect(middle).toEqual({
      page: 1,
      size: 2,
      totalElements: 7,
      totalPages: 4,
      items: [serperior, chespin],
    });

    service.list(2, 'saur', 'grass', [5, 6, 7]).subscribe((value) => {
      second = value;
    });
    flushGenerations(
      [
        { generation: '5', totalElements: 3, items: [snivy, servine] },
        { generation: '6', totalElements: 4, items: [chespin, quilladin] },
        { generation: '7', totalElements: 0, items: [] },
      ],
      'saur',
      'grass',
    );
    const later = http.expectOne(
      (request) =>
        request.params.get('generation') === '6' &&
        request.params.get('page') === '1' &&
        request.params.get('q') === 'saur' &&
        request.params.get('type') === 'grass',
    );
    later.flush(slice(1, 4, [chesnaught, entry(653, 'fennekin')]));

    expect(second).toEqual({
      page: 2,
      size: 2,
      totalElements: 7,
      totalPages: 4,
      items: [quilladin, chesnaught],
    });
  });

  it('returns an empty merged page past the end and when every generation is empty', () => {
    let past: PokemonPage | undefined;
    service.list(3, '', '', [5, 6]).subscribe((value) => {
      past = value;
    });
    flushGenerations([
      { generation: '5', totalElements: 1, items: [entry(495, 'snivy')] },
      { generation: '6', totalElements: 0, items: [] },
    ]);
    expect(past).toEqual({ page: 3, size: 2, totalElements: 1, totalPages: 1, items: [] });

    let empty: PokemonPage | undefined;
    service.list(0, '', '', [5, 6]).subscribe((value) => {
      empty = value;
    });
    for (const generation of ['5', '6']) {
      const request = http.expectOne(
        (candidate) => candidate.params.get('generation') === generation,
      );
      request.flush({ page: 0, size: 0, totalElements: 0, totalPages: 0, items: [] });
    }
    expect(empty).toEqual({ page: 0, size: 20, totalElements: 0, totalPages: 0, items: [] });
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
