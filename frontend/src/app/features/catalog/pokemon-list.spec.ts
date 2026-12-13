import { Location } from '@angular/common';
import { provideLocationMocks } from '@angular/common/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { PokemonPage } from '../../core/api/catalog.models';
import { GenerationSelection } from '../../core/generation/generation';
import { DexControls } from '../../core/navigation/dex-controls.service';
import { SyncCatalogRefresh } from '../../core/sync/sync-catalog-refresh';
import { TYPE_BADGE_COLORS } from '../../shared/type-badge';
import { pokemonListItem, pokemonPage } from '../../../testing/catalog-fixtures';
import { PokemonList } from './pokemon-list';

@Component({ selector: 'app-detail-stub', template: '' })
class DetailStub {}

function page(items: PokemonPage['items'], totalPages = items.length > 0 ? 1 : 0): PokemonPage {
  return pokemonPage({ items, totalElements: items.length, totalPages });
}

const bulbasaur = pokemonListItem();
const pikachu = pokemonListItem({
  nationalNumber: 25,
  name: 'pikachu',
  types: ['electric'],
});
const charmander = pokemonListItem({ nationalNumber: 4, name: 'charmander', types: ['fire'] });
const squirtle = pokemonListItem({ nationalNumber: 7, name: 'squirtle', types: ['water'] });

describe('PokemonList', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    localStorage.clear();
    if (typeof Element.prototype.scrollIntoView !== 'function') {
      Element.prototype.scrollIntoView = () => {};
    }
    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([
          { path: '', component: PokemonList },
          { path: 'pokemon/:nationalNumber', component: DetailStub },
        ]),
        provideLocationMocks(),
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
    vi.restoreAllMocks();
  });

  function request(url: string) {
    return http.expectOne((candidate) => candidate.method === 'GET' && candidate.url === url);
  }

  function flushInitial(body: PokemonPage, types: string[] | 'error'): void {
    const list = request('/api/pokemon');
    const typesRequest = request('/api/pokemon/types');
    expect(list.request.params.get('page')).toBe('0');
    expect(list.request.params.get('q')).toBe('');
    expect(list.request.params.get('type')).toBe('');
    expect(list.request.params.has('generation')).toBe(false);
    list.flush(body);
    if (types === 'error') {
      typesRequest.flush(null, { status: 500, statusText: 'Server Error' });
      return;
    }
    typesRequest.flush(types);
  }

  async function open(url = '/'): Promise<HTMLElement> {
    harness = await RouterTestingHarness.create(url);
    return harness.routeNativeElement!;
  }

  async function settle(): Promise<void> {
    await harness.fixture.whenStable();
  }

  async function render(
    url: string,
    body: PokemonPage,
    types: string[] | 'error',
  ): Promise<HTMLElement> {
    const compiled = await open(url);
    flushInitial(body, types);
    await settle();
    return compiled;
  }

  async function typeQuery(compiled: HTMLElement, value: string): Promise<void> {
    const input = compiled.querySelector('#pokemon-query') as HTMLInputElement;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    await settle();
  }

  async function submitSearch(compiled: HTMLElement): Promise<void> {
    (compiled.querySelector('form') as HTMLFormElement).requestSubmit();
    await settle();
  }

  async function chooseType(compiled: HTMLElement, value: string): Promise<void> {
    const select = compiled.querySelector('#pokemon-type') as HTMLSelectElement;
    select.value = value;
    select.dispatchEvent(new Event('change'));
    await settle();
  }

  function pagerButton(compiled: HTMLElement, label: string): HTMLButtonElement {
    return [...compiled.querySelectorAll('button')].find((button) =>
      button.textContent?.includes(label),
    ) as HTMLButtonElement;
  }

  it('shows a loading status before the catalog responds', async () => {
    const compiled = await open();
    await settle();

    expect(compiled.querySelector('[role="status"]')?.textContent).toContain(
      'Carregando catálogo.',
    );
    expect(compiled.querySelector('section')?.getAttribute('aria-busy')).toBe('true');
    expect(compiled.textContent).not.toContain('Nenhum Pokémon sincronizado.');

    flushInitial(page([]), []);
    await settle();
  });

  it('shows the unsynced empty state when the catalog and its types are empty', async () => {
    const compiled = await render('/', page([]), []);

    expect(compiled.textContent).toContain('Nenhum Pokémon sincronizado.');
    expect(compiled.textContent).not.toContain('Não foi possível carregar o catálogo.');
    expect(compiled.textContent).not.toContain('Nenhum Pokémon encontrado.');
    expect(compiled.querySelector('img')).toBeNull();
    expect(compiled.querySelector('button')?.textContent).not.toContain('Sincronizar');
    expect(compiled.querySelector('[aria-label="Paginação"]')?.textContent).toContain('Página 1');
    expect((compiled.querySelector('button[disabled]') as HTMLButtonElement).textContent).toContain(
      'Anterior',
    );
  });

  it('renders the national number, english name, english types and the local image', async () => {
    const compiled = await render('/', page([bulbasaur]), ['grass', 'poison']);
    const link = compiled.querySelector('a') as HTMLAnchorElement;
    const image = compiled.querySelector('img') as HTMLImageElement;

    expect(compiled.querySelector('.dex-list-number')?.textContent).toContain('#1');
    expect(compiled.querySelector('.dex-list-name')?.textContent).toContain('bulbasaur');
    expect(compiled.querySelector('.dex-list-types')?.textContent).toContain('grass');
    expect(compiled.querySelector('.dex-list-types')?.textContent).toContain('poison');
    expect(compiled.querySelector('ul.dex-list')).not.toBeNull();
    expect(compiled.querySelector('.dex-list-item')).not.toBeNull();
    expect(compiled.querySelector('.dex-list-preview')?.textContent).toContain('Nenhum selecionado.');
    expect(compiled.querySelector('.dex-pager')).not.toBeNull();
    expect(image.getAttribute('src')).toBe('/api/pokemon/1/image');
    expect(image.getAttribute('src')).not.toContain('pokeapi');
    expect(image.getAttribute('alt')).toBe('');
    expect(link.getAttribute('href')).toBe('/pokemon/1');
    expect(link.textContent).toContain('bulbasaur');
    const badges = [...compiled.querySelectorAll('.type-badge')];
    expect(badges.map((badge) => badge.getAttribute('data-type'))).toEqual(['grass', 'poison']);
    expect((badges[0] as HTMLElement).style.backgroundColor).not.toBe('');
    expect((badges[0] as HTMLElement).style.color).not.toBe('');
  });

  it('colors every official type on the card', async () => {
    const types = Object.keys(TYPE_BADGE_COLORS);
    const compiled = await render('/', page([{ ...bulbasaur, types }]), types);
    const badges = [...compiled.querySelectorAll('.type-badge')];

    expect(badges).toHaveLength(18);
    expect(badges.map((badge) => badge.getAttribute('data-type'))).toEqual(types);
    for (const badge of badges) {
      expect((badge as HTMLElement).style.backgroundColor).not.toBe('');
    }
  });

  it('commits the trimmed query when Buscar is clicked and does not search while typing', async () => {
    const compiled = await render('/', page([bulbasaur]), ['grass']);
    await typeQuery(compiled, '  025 ');
    http.expectNone((candidate) => candidate.url === '/api/pokemon');
    (compiled.querySelector('button[type="submit"]') as HTMLButtonElement).click();
    await settle();

    const list = request('/api/pokemon');
    expect(list.request.params.get('q')).toBe('025');
    expect(list.request.params.get('type')).toBe('');
    expect(list.request.params.get('page')).toBe('0');
    list.flush(page([bulbasaur]));
    await settle();
  });

  it('submits the same query when the form receives Enter', async () => {
    const compiled = await render('/', page([bulbasaur]), ['grass']);
    await typeQuery(compiled, 'pika chu');
    await submitSearch(compiled);

    const list = request('/api/pokemon');
    expect(list.request.params.get('q')).toBe('pika chu');
    expect(list.request.params.get('page')).toBe('0');
    list.flush(page([pikachu]));
    await settle();
    expect(compiled.querySelector('.dex-list-name')?.textContent).toContain('pikachu');
  });

  it('sends the selected type and keeps the committed query with it', async () => {
    const compiled = await render('/', page([bulbasaur, pikachu], 1), ['electric', 'grass']);
    await typeQuery(compiled, 'pika');
    await chooseType(compiled, 'electric');

    const ignoredDraft = request('/api/pokemon');
    expect(ignoredDraft.request.params.get('q')).toBe('');
    expect(ignoredDraft.request.params.get('type')).toBe('electric');
    expect(ignoredDraft.request.params.get('page')).toBe('0');
    ignoredDraft.flush(page([pikachu]));
    await settle();

    await submitSearch(compiled);
    const combined = request('/api/pokemon');
    expect(combined.request.params.get('q')).toBe('pika');
    expect(combined.request.params.get('type')).toBe('electric');
    expect(combined.request.params.get('page')).toBe('0');
    combined.flush(page([]));
    await settle();

    expect(compiled.textContent).toContain('Nenhum Pokémon encontrado.');
    expect(compiled.textContent).not.toContain('Nenhum Pokémon sincronizado.');
  });

  it('asks for the next page in zero-based paging and labels it in one-based form', async () => {
    const compiled = await render('/', page([bulbasaur], 2), ['grass']);
    const next = pagerButton(compiled, 'Próxima');

    expect(next.disabled).toBe(false);
    next.click();
    await settle();

    const list = request('/api/pokemon');
    expect(list.request.params.get('page')).toBe('1');
    expect(list.request.params.get('q')).toBe('');
    expect(list.request.params.get('type')).toBe('');
    list.flush({ ...page([pikachu], 2), page: 1 });
    await settle();

    expect(compiled.querySelector('nav')?.textContent).toContain('Página 2');
    const previous = pagerButton(compiled, 'Anterior');
    expect(previous.disabled).toBe(false);
    previous.click();
    await settle();

    const back = request('/api/pokemon');
    expect(back.request.params.get('page')).toBe('0');
    back.flush(page([bulbasaur], 2));
    await settle();
    expect(compiled.querySelector('nav')?.textContent).toContain('Página 1');
  });

  it('does not use the empty-catalog text when the listing request fails', async () => {
    const compiled = await open();
    const list = request('/api/pokemon');
    list.flush({ message: 'falha' }, { status: 500, statusText: 'Server Error' });
    request('/api/pokemon/types').flush([]);
    await settle();

    expect(compiled.querySelector('[role="alert"]')?.textContent).toContain(
      'Não foi possível carregar o catálogo.',
    );
    expect(compiled.textContent).not.toContain('Nenhum Pokémon sincronizado.');
    expect(compiled.textContent).not.toContain('Nenhum Pokémon encontrado.');
    expect(compiled.querySelector('nav')).toBeNull();
  });

  it('still lists pokemon when the type catalog fails', async () => {
    const compiled = await render('/', page([pikachu]), 'error');

    expect(compiled.querySelector('.dex-list-name')?.textContent).toContain('pikachu');
    expect(compiled.querySelectorAll('#pokemon-type option')).toHaveLength(1);
    expect(compiled.textContent).not.toContain('Nenhum Pokémon sincronizado.');
  });

  it('shows a miss instead of the unsynced text when types exist but the page is empty', async () => {
    const compiled = await render('/', page([]), ['electric']);

    expect(compiled.textContent).toContain('Nenhum Pokémon encontrado.');
    expect(compiled.textContent).not.toContain('Nenhum Pokémon sincronizado.');
  });

  it('ignores an older page response after a newer request', async () => {
    const compiled = await render('/', page([bulbasaur]), ['grass']);
    await typeQuery(compiled, 'bulba');
    await submitSearch(compiled);
    await typeQuery(compiled, 'pika');
    await submitSearch(compiled);

    const pending = http.match((candidate) => candidate.url === '/api/pokemon');
    expect(pending).toHaveLength(2);
    expect(pending[0].request.params.get('q')).toBe('bulba');
    expect(pending[1].request.params.get('q')).toBe('pika');
    pending[0].flush(page([bulbasaur]));
    await settle();
    expect(compiled.textContent).toContain('Carregando catálogo.');

    pending[1].flush(page([pikachu]));
    await settle();
    expect(compiled.querySelector('.dex-list-name')?.textContent).toContain('pikachu');
    expect(compiled.textContent).not.toContain('bulbasaur');
  });

  it('ignores an older failed response after a newer request', async () => {
    const compiled = await render('/', page([bulbasaur]), ['grass']);
    await typeQuery(compiled, 'bulba');
    await submitSearch(compiled);
    await typeQuery(compiled, 'pika');
    await submitSearch(compiled);

    const pending = http.match((candidate) => candidate.url === '/api/pokemon');
    pending[0].flush(null, { status: 500, statusText: 'Server Error' });
    await settle();
    expect(compiled.textContent).not.toContain('Não foi possível carregar o catálogo.');

    pending[1].flush(page([pikachu]));
    await settle();
    expect(compiled.querySelector('.dex-list-name')?.textContent).toContain('pikachu');
  });

  it('resets paging when the filter changes and disables the next page on a single page', async () => {
    const compiled = await render('/', page([bulbasaur], 2), ['grass', 'electric']);
    pagerButton(compiled, 'Próxima').click();
    await settle();
    const next = request('/api/pokemon');
    next.flush({ ...page([pikachu], 2), page: 1 });
    await settle();

    await chooseType(compiled, 'grass');
    const filtered = request('/api/pokemon');
    expect(filtered.request.params.get('page')).toBe('0');
    expect(filtered.request.params.get('type')).toBe('grass');
    filtered.flush(page([bulbasaur], 1));
    await settle();

    expect(pagerButton(compiled, 'Próxima').disabled).toBe(true);
    expect(compiled.querySelector('nav')?.textContent).toContain('Página 1');
  });

  it('sends generation, resets the page, and omits it again for Todas', async () => {
    const compiled = await render('/', page([bulbasaur], 2), ['grass', 'electric']);
    pagerButton(compiled, 'Próxima').click();
    await settle();
    const next = request('/api/pokemon');
    expect(next.request.params.get('page')).toBe('1');
    expect(next.request.params.has('generation')).toBe(false);
    next.flush({ ...page([pikachu], 2), page: 1 });
    await settle();

    TestBed.inject(GenerationSelection).select('2');
    await settle();
    const filtered = request('/api/pokemon');
    expect(filtered.request.params.get('generation')).toBe('2');
    expect(filtered.request.params.get('page')).toBe('0');
    expect(filtered.request.params.get('q')).toBe('');
    expect(filtered.request.params.get('type')).toBe('');
    filtered.flush(page([]));
    await settle();
    expect(compiled.textContent).toContain('Nenhum Pokémon encontrado.');

    TestBed.inject(GenerationSelection).select('all');
    await settle();
    const all = request('/api/pokemon');
    expect(all.request.params.has('generation')).toBe(false);
    expect(all.request.params.get('page')).toBe('0');
    all.flush(page([bulbasaur], 2));
    await settle();
    expect(compiled.querySelector('.dex-list-name')?.textContent).toContain('bulbasaur');
  });

  it('loads generations 5 through 9 together for Gen 5+', async () => {
    const compiled = await render('/', page([bulbasaur]), ['grass']);
    TestBed.inject(GenerationSelection).select('5');
    await settle();

    const pending = http.match((candidate) => candidate.url === '/api/pokemon');
    const generations = pending
      .map((candidate) => candidate.request.params.get('generation'))
      .sort();
    expect(generations).toEqual(['5', '6', '7', '8', '9']);
    expect(pending.every((candidate) => candidate.request.params.get('page') === '0')).toBe(true);

    const snivy = pokemonListItem({ nationalNumber: 495, name: 'snivy', types: ['grass'] });
    const chespin = pokemonListItem({ nationalNumber: 650, name: 'chespin', types: ['grass'] });
    for (const candidate of pending) {
      const generation = candidate.request.params.get('generation');
      if (generation === '5') {
        candidate.flush(page([snivy]));
      } else if (generation === '6') {
        candidate.flush(page([chespin]));
      } else {
        candidate.flush(page([]));
      }
    }
    await settle();
    expect(compiled.textContent).toContain('snivy');
    expect(compiled.textContent).toContain('chespin');
    expect(compiled.textContent).not.toContain('bulbasaur');
  });

  it('offers every catalog type after Todos os tipos', async () => {
    const compiled = await render('/', page([bulbasaur]), ['electric', 'grass']);
    const options = [...compiled.querySelectorAll('#pokemon-type option')].map(
      (option) => option.textContent,
    );

    expect(options).toEqual(['Todos os tipos', 'electric', 'grass']);
  });

  it('loads a deep link into the fields, the generation and the api request', async () => {
    const compiled = await open('/?q=pika&type=electric&gen=1&page=2&sel=25');
    const list = request('/api/pokemon');
    expect(list.request.params.get('q')).toBe('pika');
    expect(list.request.params.get('type')).toBe('electric');
    expect(list.request.params.get('generation')).toBe('1');
    expect(list.request.params.get('page')).toBe('1');
    list.flush(page([pikachu]));
    request('/api/pokemon/types').flush(['electric', 'grass']);
    await settle();

    expect((compiled.querySelector('#pokemon-query') as HTMLInputElement).value).toBe('pika');
    expect((compiled.querySelector('#pokemon-type') as HTMLSelectElement).value).toBe('electric');
    expect(compiled.querySelector('nav')?.textContent).toContain('Página 2');
    expect(TestBed.inject(GenerationSelection).current()).toBe('1');
    expect(localStorage.getItem('pokedex.generation')).toBe('1');
    expect(compiled.querySelector('a')?.getAttribute('aria-current')).toBe('true');
  });

  it('sem gen na URL usa a seleção atual e escreve gen na URL', async () => {
    TestBed.inject(GenerationSelection).select('3');
    await open('/');
    const list = request('/api/pokemon');
    expect(list.request.params.get('generation')).toBe('3');
    expect(list.request.params.get('page')).toBe('0');
    list.flush(page([bulbasaur]));
    request('/api/pokemon/types').flush(['grass']);
    await settle();

    expect(TestBed.inject(Router).url).toContain('gen=3');
    expect(TestBed.inject(Router).url).not.toMatch(/[?&]gen=all/);
    expect(TestBed.inject(GenerationSelection).current()).toBe('3');
    expect(localStorage.getItem('pokedex.generation')).toBe('3');
  });

  it('does not open A when sel is outside the current page', async () => {
    const compiled = await open('/?page=2&sel=1');
    const list = request('/api/pokemon');
    expect(list.request.params.get('page')).toBe('1');
    list.flush({ ...page([pikachu], 2), page: 1 });
    request('/api/pokemon/types').flush(['electric']);
    await settle();

    expect(TestBed.inject(DexControls).press('a')).toBe(false);
    expect(TestBed.inject(Router).url).not.toContain('/pokemon/');
    expect(compiled.querySelector('a[href="/pokemon/25"]')).not.toBeNull();
    expect(compiled.querySelector('[aria-current]')).toBeNull();
  });

  it('updates the url with replaceUrl when the search, type or page changes', async () => {
    const compiled = await render('/', page([bulbasaur], 2), ['electric', 'grass']);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate');

    await typeQuery(compiled, 'pika');
    await submitSearch(compiled);
    expect(navigate).toHaveBeenLastCalledWith(
      [],
      expect.objectContaining({
        replaceUrl: true,
        queryParams: expect.objectContaining({ q: 'pika', page: null }),
      }),
    );
    request('/api/pokemon').flush(page([pikachu], 2));
    await settle();

    await chooseType(compiled, 'electric');
    expect(navigate).toHaveBeenLastCalledWith(
      [],
      expect.objectContaining({
        replaceUrl: true,
        queryParams: expect.objectContaining({ q: 'pika', type: 'electric' }),
      }),
    );
    request('/api/pokemon').flush(page([pikachu], 2));
    await settle();

    pagerButton(compiled, 'Próxima').click();
    await settle();
    expect(navigate).toHaveBeenLastCalledWith(
      [],
      expect.objectContaining({
        replaceUrl: true,
        queryParams: expect.objectContaining({ page: 2 }),
      }),
    );
    request('/api/pokemon').flush({ ...page([pikachu], 2), page: 1 });
    await settle();
    expect(TestBed.inject(Router).url).toContain('page=2');
    expect(TestBed.inject(Router).url).toContain('q=pika');
    expect(TestBed.inject(Router).url).toContain('type=electric');
  });

  it('moves aria-current with the arrows and opens the selection on A', async () => {
    const compiled = await render('/', page([bulbasaur, pikachu]), ['grass', 'electric']);
    const controls = TestBed.inject(DexControls);
    const router = TestBed.inject(Router);

    expect(controls.press('a')).toBe(false);
    expect(router.url).toBe('/');

    controls.press('right');
    await settle();
    const links = () => [...compiled.querySelectorAll('ul.dex-list a')];
    expect(links()[0].getAttribute('aria-current')).toBe('true');
    expect(links()[0].classList.contains('is-selected')).toBe(true);
    expect(router.url).toContain('sel=1');
    http.expectNone((candidate) => candidate.url === '/api/pokemon');

    controls.press('up');
    await settle();
    expect(links()[0].getAttribute('aria-current')).toBe('true');

    controls.press('right');
    await settle();
    expect(links()[1].getAttribute('aria-current')).toBe('true');
    expect(links()[0].getAttribute('aria-current')).toBeNull();

    controls.press('a');
    await settle();
    expect(router.url).toBe('/pokemon/25');
  });

  it('shows the selected item in the preview as the selection moves', async () => {
    const compiled = await render('/?sel=1', page([bulbasaur, pikachu]), ['grass', 'electric']);
    const preview = () => compiled.querySelector('.dex-list-preview');

    expect(preview()?.textContent).toContain('bulbasaur');
    expect(preview()?.querySelector('img')?.getAttribute('src')).toBe('/api/pokemon/1/image');

    TestBed.inject(DexControls).press('right');
    await settle();

    expect(preview()?.textContent).toContain('pikachu');
    expect(preview()?.querySelector('img')?.getAttribute('src')).toBe('/api/pokemon/25/image');
    expect(preview()?.textContent).not.toContain('bulbasaur');
  });

  it('clears the preview when the selected id is not on the page', async () => {
    const compiled = await render('/?sel=999', page([bulbasaur]), ['grass']);

    expect(compiled.querySelector('.dex-list-preview')?.textContent).toContain(
      'Nenhum selecionado.',
    );
    expect(compiled.querySelector('.dex-list-preview img')).toBeNull();
  });

  it('moves down by the items that share the first row', async () => {
    const compiled = await render('/', page([bulbasaur, pikachu, charmander, squirtle]), [
      'fire',
      'water',
      'grass',
      'electric',
    ]);
    const rows = [...compiled.querySelectorAll('ul.dex-list > li')] as HTMLElement[];
    rows.forEach((row, index) => {
      Object.defineProperty(row, 'offsetTop', { configurable: true, value: index < 2 ? 0 : 40 });
    });

    const controls = TestBed.inject(DexControls);
    controls.press('down');
    await settle();
    controls.press('down');
    await settle();

    expect(compiled.querySelector('a[href="/pokemon/4"]')?.getAttribute('aria-current')).toBe(
      'true',
    );
  });

  it('selects the far edge after the d-pad changes page', async () => {
    const compiled = await render('/', page([bulbasaur], 2), ['grass']);
    const controls = TestBed.inject(DexControls);

    controls.press('right');
    await settle();
    controls.press('right');
    await settle();

    const next = request('/api/pokemon');
    expect(next.request.params.get('page')).toBe('1');
    next.flush({ ...page([pikachu], 2), page: 1 });
    await settle();
    expect(compiled.querySelector('a[href="/pokemon/25"]')?.getAttribute('aria-current')).toBe(
      'true',
    );
    expect(TestBed.inject(Router).url).toContain('page=2');
    expect(TestBed.inject(Router).url).toContain('sel=25');

    controls.press('left');
    await settle();
    const back = request('/api/pokemon');
    expect(back.request.params.get('page')).toBe('0');
    back.flush(page([bulbasaur, pikachu], 2));
    await settle();
    expect(compiled.querySelector('a[href="/pokemon/25"]')?.getAttribute('aria-current')).toBe(
      'true',
    );
  });

  it('does not steal focus when the url has no selection', async () => {
    const scroll = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => {});
    const focus = vi.spyOn(HTMLElement.prototype, 'focus').mockImplementation(() => {});
    const compiled = await render('/', page([bulbasaur, pikachu]), ['electric']);

    expect(scroll).not.toHaveBeenCalled();
    expect(focus).not.toHaveBeenCalled();
    expect(compiled.querySelector('[aria-current]')).toBeNull();
  });

  it('scrolls and focuses the selected item after a deep link loads', async () => {
    const scroll = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => {});
    const focus = vi.spyOn(HTMLElement.prototype, 'focus').mockImplementation(() => {});
    const compiled = await open('/?sel=25');
    flushInitial(page([bulbasaur, pikachu]), ['electric']);
    await settle();

    const link = compiled.querySelector('a[href="/pokemon/25"]') as HTMLAnchorElement;
    expect(link.getAttribute('aria-current')).toBe('true');
    expect(scroll).toHaveBeenCalledWith({ block: 'center' });
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(focus.mock.instances).toContain(link);
  });

  it('records sel on the list entry before a click opens the detail', async () => {
    const compiled = await render('/', page([bulbasaur, pikachu]), ['grass']);
    const replace = vi.spyOn(TestBed.inject(Location), 'replaceState');

    (compiled.querySelector('a[href="/pokemon/25"]') as HTMLAnchorElement).click();
    await settle();

    const recorded = replace.mock.calls.map((call) =>
      call[1] ? `${call[0]}?${call[1]}` : String(call[0]),
    );
    expect(recorded.some((url) => url.includes('sel=25'))).toBe(true);
    expect(TestBed.inject(Router).url).toBe('/pokemon/25');
  });

  it('leaves modified clicks to the browser', async () => {
    const compiled = await render('/', page([bulbasaur]), ['grass']);
    const link = compiled.querySelector('a') as HTMLAnchorElement;
    link.addEventListener('click', (event) => event.preventDefault(), { capture: true });
    link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true }));
    await settle();

    expect(TestBed.inject(Router).url).toBe('/');
  });

  it('keeps the filtered url when B has no history', async () => {
    const compiled = await open('/?q=pika&type=electric&gen=1&page=2&sel=25');
    const list = request('/api/pokemon');
    list.flush(page([pikachu]));
    request('/api/pokemon/types').flush(['electric']);
    await settle();

    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl');
    TestBed.inject(DexControls).press('b');
    await settle();

    expect(navigate).not.toHaveBeenCalled();
    const url = TestBed.inject(Router).url;
    expect(url).toContain('q=pika');
    expect(url).toContain('type=electric');
    expect(url).toContain('gen=1');
    expect(url).toContain('page=2');
    expect(url).toContain('sel=25');
    expect(compiled.querySelector('h2')?.textContent).toContain('Catálogo');
  });

  it('reloads the first page when the catalog refresh fires', async () => {
    const compiled = await render('/', page([bulbasaur], 2), ['grass']);
    TestBed.inject(SyncCatalogRefresh).notify();
    await settle();
    const samePage = request('/api/pokemon');
    expect(samePage.request.params.get('page')).toBe('0');
    samePage.flush(page([bulbasaur], 2));
    request('/api/pokemon/types').flush(['grass']);
    await settle();

    pagerButton(compiled, 'Próxima').click();
    await settle();
    request('/api/pokemon').flush({ ...page([pikachu], 2), page: 1 });
    await settle();

    TestBed.inject(SyncCatalogRefresh).notify();
    await settle();
    const reset = request('/api/pokemon');
    expect(reset.request.params.get('page')).toBe('0');
    reset.flush(page([bulbasaur], 2));
    request('/api/pokemon/types').flush(['grass']);
    await settle();
    expect(compiled.querySelector('nav')?.textContent).toContain('Página 1');
  });
});
