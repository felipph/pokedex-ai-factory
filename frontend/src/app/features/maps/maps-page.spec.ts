import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { TestBed } from '@angular/core/testing';
import { pokemonDetail } from '../../../testing/catalog-fixtures';
import { regionLocation, regionLocations, regionPokemon } from '../../../testing/region-fixtures';
import { routes } from '../../app.routes';
import { RegionLocations } from '../../core/api/catalog.models';
import { DexControls } from '../../core/navigation/dex-controls.service';
import { DexHistory } from '../../core/navigation/dex-history.service';
import { SyncCatalogRefresh } from '../../core/sync/sync-catalog-refresh';

const kanto = regionLocations({
  locations: [
    regionLocation({
      pokemon: [
        regionPokemon(),
        regionPokemon({ nationalNumber: 16, name: 'pidgey', maxChance: 50, versionNames: ['red'] }),
      ],
    }),
  ],
});

describe('MapsPage', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter(routes)],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  async function open(url: string): Promise<HTMLElement> {
    harness = await RouterTestingHarness.create(url);
    const compiled = harness.routeNativeElement;
    expect(compiled).not.toBeNull();
    return compiled!;
  }

  function regionRequest(region: string) {
    return http.expectOne(
      (candidate) =>
        candidate.method === 'GET' && candidate.url === `/api/regions/${region}/locations`,
    );
  }

  async function flushRegion(region: string, body: RegionLocations | 'error'): Promise<void> {
    const request = regionRequest(region);
    if (body === 'error') {
      request.flush(null, { status: 500, statusText: 'Server Error' });
    } else {
      request.flush(body);
    }
    await harness.fixture.whenStable();
  }

  it('redirects an unknown region to kanto', async () => {
    const compiled = await open('/maps/atlantis');
    await harness.fixture.whenStable();

    expect(TestBed.inject(Router).url).toBe('/maps/kanto');
    expect(http.match((candidate) => candidate.url.includes('atlantis'))).toEqual([]);

    await flushRegion('kanto', kanto);
    expect(compiled.textContent).toContain('Viridian Forest');
  });

  it('redirects /maps to /maps/kanto', async () => {
    await open('/maps');
    await harness.fixture.whenStable();

    expect(TestBed.inject(Router).url).toBe('/maps/kanto');
    await flushRegion('kanto', regionLocations({ locations: [] }));
  });

  it('shows a loading status before the locations respond', async () => {
    const compiled = await open('/maps/kanto');

    expect(compiled.querySelector('[role="status"]')?.textContent).toContain('Carregando locais.');
    expect(compiled.querySelector('section')?.getAttribute('aria-busy')).toBe('true');
    expect(compiled.querySelector('.region-map-figure img')?.getAttribute('src')).toBe(
      '/maps/kanto.webp',
    );
    expect(TestBed.inject(DexControls).press('down')).toBe(false);
    expect(TestBed.inject(DexControls).press('a')).toBe(false);

    await flushRegion('kanto', kanto);
  });

  it('shows an alert when the locations request fails', async () => {
    const compiled = await open('/maps/kanto');
    await flushRegion('kanto', 'error');

    expect(compiled.querySelector('[role="alert"]')?.textContent).toContain(
      'Não foi possível carregar os locais.',
    );
    expect(compiled.textContent).not.toContain('Carregando locais.');
    expect(compiled.textContent).not.toContain('Nenhum encontro desta região no catálogo local.');
    expect(compiled.querySelector('.region-map-figure img')).not.toBeNull();
  });

  it('shows the empty state when the region has no encounters', async () => {
    const compiled = await open('/maps/johto');
    await flushRegion('johto', regionLocations({ region: 'johto', locations: [] }));

    expect(compiled.querySelector('[role="status"]')?.textContent).toContain(
      'Nenhum encontro desta região no catálogo local.',
    );
    expect(compiled.querySelector('a.pokemon-link')).toBeNull();
    expect(compiled.querySelector('[aria-current="page"]')?.textContent).toContain('Johto');
  });

  it('links each local pokemon to its detail', async () => {
    const compiled = await open('/maps/kanto');
    await flushRegion('kanto', kanto);

    const links = [...compiled.querySelectorAll('a.pokemon-link')] as HTMLAnchorElement[];
    expect(compiled.textContent).toContain('Viridian Forest');
    expect(links).toHaveLength(2);
    expect(links[0].getAttribute('href')).toBe('/pokemon/25');
    expect(links[0].textContent).toContain('#025');
    expect(links[0].textContent).toContain('pikachu');
    expect(links[0].querySelector('img')?.getAttribute('src')).toBe('/api/pokemon/25/image');
    expect(links[0].getAttribute('aria-current')).toBe('true');
    expect(links[1].getAttribute('href')).toBe('/pokemon/16');
    expect(links[1].textContent).toContain('#016');
    expect(links[1].textContent).toContain('pidgey');
    expect(compiled.querySelectorAll('nav[aria-label="Regiões"] a')).toHaveLength(10);
  });

  it('moves the selection with down and opens it with A', async () => {
    const compiled = await open('/maps/kanto');
    await flushRegion('kanto', kanto);
    const controls = TestBed.inject(DexControls);

    expect(controls.press('up')).toBe(true);
    expect(compiled.querySelector('[aria-current="true"]')?.textContent).toContain('pikachu');

    expect(controls.press('down')).toBe(true);
    harness.detectChanges();
    const current = compiled.querySelector('a.pokemon-link[aria-current="true"]');
    expect(current?.textContent).toContain('pidgey');
    expect(document.activeElement).toBe(current);

    expect(controls.press('a')).toBe(true);
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/pokemon/16');

    const detail = http.expectOne(
      (candidate) => candidate.method === 'GET' && candidate.url === '/api/pokemon/16',
    );
    detail.flush(
      pokemonDetail({ nationalNumber: 16, name: 'pidgey', types: ['normal', 'flying'] }),
    );
    await harness.fixture.whenStable();
  });

  it('does not consume B, so history can go back', async () => {
    await open('/maps/kanto');
    await flushRegion('kanto', kanto);
    const back = vi.spyOn(TestBed.inject(DexHistory), 'back').mockImplementation(() => undefined);

    expect(TestBed.inject(DexControls).press('b')).toBe(true);
    expect(back).toHaveBeenCalledOnce();
    expect(TestBed.inject(Router).url).toBe('/maps/kanto');
  });

  it('steps to the next and previous region and stops at the edges', async () => {
    const compiled = await open('/maps/kanto');
    await flushRegion('kanto', kanto);
    const controls = TestBed.inject(DexControls);
    const router = TestBed.inject(Router);

    expect(controls.press('left')).toBe(true);
    await harness.fixture.whenStable();
    expect(router.url).toBe('/maps/kanto');
    http.expectNone((candidate) => candidate.url !== '/api/regions/kanto/locations');

    expect(controls.press('right')).toBe(true);
    await harness.fixture.whenStable();
    await flushRegion('johto', regionLocations({ region: 'johto', locations: [] }));
    expect(router.url).toBe('/maps/johto');
    expect(compiled.textContent).toContain('Nenhum encontro desta região no catálogo local.');

    expect(controls.press('left')).toBe(true);
    await harness.fixture.whenStable();
    await flushRegion('kanto', kanto);
    expect(router.url).toBe('/maps/kanto');
    expect(compiled.textContent).toContain('pikachu');
  });

  it('stops on the last region', async () => {
    await open('/maps/paldea');
    await flushRegion('paldea', regionLocations({ region: 'paldea', locations: [] }));
    const controls = TestBed.inject(DexControls);

    expect(controls.press('right')).toBe(true);
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/maps/paldea');
    http.expectNone(() => true);
  });

  it('redirects a mixed-case region to the canonical url', async () => {
    const compiled = await open('/maps/Kanto');
    await harness.fixture.whenStable();

    expect(TestBed.inject(Router).url).toBe('/maps/kanto');
    expect(
      http.match((candidate) => /kanto/i.test(candidate.url) && candidate.url.includes('Kanto')),
    ).toEqual([]);

    await flushRegion('kanto', kanto);
    expect(compiled.textContent).toContain('Viridian Forest');
    expect(compiled.textContent).not.toContain('Carregando locais.');
  });

  it('keeps the list and the selection while a catalog refresh reloads', async () => {
    const compiled = await open('/maps/kanto');
    await flushRegion('kanto', kanto);
    const controls = TestBed.inject(DexControls);

    expect(controls.press('down')).toBe(true);
    harness.detectChanges();
    expect(compiled.querySelector('[aria-current="true"]')?.textContent).toContain('pidgey');

    TestBed.inject(SyncCatalogRefresh).notify();
    await harness.fixture.whenStable();
    expect(compiled.textContent).toContain('pidgey');
    expect(compiled.textContent).toContain('pikachu');
    expect(compiled.textContent).not.toContain('Carregando locais.');
    expect(compiled.querySelector('section')?.getAttribute('aria-busy')).toBeNull();
    expect(compiled.querySelector('[aria-current="true"]')?.textContent).toContain('pidgey');

    await flushRegion('kanto', kanto);
    expect(compiled.textContent).not.toContain('Carregando locais.');
    expect(compiled.querySelector('[aria-current="true"]')?.textContent).toContain('pidgey');

    TestBed.inject(SyncCatalogRefresh).notify();
    const swapped = regionLocations({
      locations: [
        regionLocation({
          pokemon: [
            regionPokemon({
              nationalNumber: 16,
              name: 'pidgey',
              maxChance: 50,
              versionNames: ['red'],
            }),
            regionPokemon(),
          ],
        }),
      ],
    });
    await flushRegion('kanto', swapped);
    expect(compiled.textContent).not.toContain('Carregando locais.');
    expect(compiled.querySelector('[aria-current="true"]')?.textContent).toContain('pidgey');

    TestBed.inject(SyncCatalogRefresh).notify();
    await flushRegion(
      'kanto',
      regionLocations({
        locations: [regionLocation({ pokemon: [regionPokemon()] })],
      }),
    );
    expect(compiled.querySelector('[aria-current="true"]')?.textContent).toContain('pikachu');
    expect(compiled.textContent).not.toContain('pidgey');
    expect(compiled.textContent).not.toContain('Carregando locais.');
  });

  it('reloads the current region when the catalog refresh fires', async () => {
    const compiled = await open('/maps/kanto');
    await flushRegion('kanto', kanto);
    expect(compiled.textContent).toContain('pikachu');

    TestBed.inject(SyncCatalogRefresh).notify();
    await flushRegion('kanto', regionLocations({ locations: [] }));

    expect(compiled.textContent).toContain('Nenhum encontro desta região no catálogo local.');
    expect(compiled.textContent).not.toContain('pikachu');
  });

  it('keeps the selection moved while a catalog refresh is in flight', async () => {
    const compiled = await open('/maps/kanto');
    await flushRegion('kanto', kanto);
    const controls = TestBed.inject(DexControls);
    expect(compiled.querySelector('[aria-current="true"]')?.textContent).toContain('pikachu');

    TestBed.inject(SyncCatalogRefresh).notify();
    expect(controls.press('down')).toBe(true);
    harness.detectChanges();
    expect(compiled.querySelector('[aria-current="true"]')?.textContent).toContain('pidgey');

    await flushRegion(
      'kanto',
      regionLocations({
        locations: [
          regionLocation({
            pokemon: [
              regionPokemon({
                nationalNumber: 16,
                name: 'pidgey',
                maxChance: 50,
                versionNames: ['red'],
              }),
              regionPokemon(),
            ],
          }),
        ],
      }),
    );

    expect(compiled.textContent).not.toContain('Carregando locais.');
    expect(compiled.querySelector('[aria-current="true"]')?.textContent).toContain('pidgey');
  });

  it('keeps the list when a catalog refresh fails and signals the failure', async () => {
    const compiled = await open('/maps/kanto');
    await flushRegion('kanto', kanto);
    const controls = TestBed.inject(DexControls);
    expect(controls.press('down')).toBe(true);
    harness.detectChanges();

    TestBed.inject(SyncCatalogRefresh).notify();
    await flushRegion('kanto', 'error');

    expect(compiled.textContent).toContain('pikachu');
    expect(compiled.textContent).toContain('pidgey');
    expect(compiled.textContent).toContain('Viridian Forest');
    expect(compiled.querySelector('[aria-current="true"]')?.textContent).toContain('pidgey');
    expect(compiled.querySelector('[role="alert"]')?.textContent).toContain(
      'Não foi possível atualizar os locais.',
    );
    expect(compiled.textContent).not.toContain('Não foi possível carregar os locais.');
    expect(compiled.querySelector('section')?.getAttribute('aria-busy')).toBeNull();

    TestBed.inject(SyncCatalogRefresh).notify();
    await flushRegion('kanto', kanto);
    expect(compiled.querySelector('[role="alert"]')).toBeNull();
    expect(compiled.querySelector('[aria-current="true"]')?.textContent).toContain('pidgey');
  });
});
