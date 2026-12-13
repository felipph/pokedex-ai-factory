import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PokemonPage } from '../core/pokemon-api.service';
import { TYPE_BADGE_COLORS } from '../core/type-badge';
import { GenerationSelection } from '../generation/generation';
import { PokemonList } from './pokemon-list';

function page(items: PokemonPage['items'], totalPages = items.length > 0 ? 1 : 0): PokemonPage {
  return {
    page: 0,
    size: 20,
    totalElements: items.length,
    totalPages,
    items,
  };
}

const bulbasaur = {
  nationalNumber: 1,
  name: 'bulbasaur',
  types: ['grass', 'poison'],
  imageUrl: '/api/pokemon/1/image',
};

const pikachu = {
  nationalNumber: 25,
  name: 'pikachu',
  types: ['electric'],
  imageUrl: '/api/pokemon/25/image',
};

describe('PokemonList', () => {
  let fixture: ComponentFixture<PokemonList>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PokemonList],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  function create(): HTMLElement {
    fixture = TestBed.createComponent(PokemonList);
    return fixture.nativeElement as HTMLElement;
  }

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

  async function settle(): Promise<void> {
    await fixture.whenStable();
  }

  async function render(body: PokemonPage, types: string[] | 'error'): Promise<HTMLElement> {
    const compiled = create();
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

  it('shows a loading status before the catalog responds', async () => {
    const compiled = create();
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
    const compiled = await render(page([]), []);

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
    const compiled = await render(page([bulbasaur]), ['grass', 'poison']);
    const link = compiled.querySelector('a') as HTMLAnchorElement;
    const image = compiled.querySelector('img') as HTMLImageElement;

    expect(compiled.querySelector('.number')?.textContent).toContain('#1');
    expect(compiled.querySelector('.name')?.textContent).toContain('bulbasaur');
    expect(compiled.querySelector('.types')?.textContent).toContain('grass');
    expect(compiled.querySelector('.types')?.textContent).toContain('poison');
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
    const compiled = await render(page([{ ...bulbasaur, types }]), types);
    const badges = [...compiled.querySelectorAll('.type-badge')];

    expect(badges).toHaveLength(18);
    expect(badges.map((badge) => badge.getAttribute('data-type'))).toEqual(types);
    for (const badge of badges) {
      expect((badge as HTMLElement).style.backgroundColor).not.toBe('');
    }
  });

  it('sends the whole query text when Buscar is clicked', async () => {
    const compiled = await render(page([bulbasaur]), ['grass']);
    await typeQuery(compiled, '  025 ');
    (compiled.querySelector('button[type="submit"]') as HTMLButtonElement).click();
    await settle();

    const list = request('/api/pokemon');
    expect(list.request.params.get('q')).toBe('  025 ');
    expect(list.request.params.get('type')).toBe('');
    expect(list.request.params.get('page')).toBe('0');
    list.flush(page([bulbasaur]));
    await settle();
  });

  it('submits the same query when the form receives Enter', async () => {
    const compiled = await render(page([bulbasaur]), ['grass']);
    await typeQuery(compiled, 'pika chu');
    await submitSearch(compiled);

    const list = request('/api/pokemon');
    expect(list.request.params.get('q')).toBe('pika chu');
    expect(list.request.params.get('page')).toBe('0');
    list.flush(page([pikachu]));
    await settle();
    expect(compiled.querySelector('.name')?.textContent).toContain('pikachu');
  });

  it('sends the selected type and keeps the committed query with it', async () => {
    const compiled = await render(page([bulbasaur, pikachu], 1), ['electric', 'grass']);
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
    const compiled = await render(page([bulbasaur], 2), ['grass']);
    const next = [...compiled.querySelectorAll('button')].find((button) =>
      button.textContent?.includes('Próxima'),
    ) as HTMLButtonElement;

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
    const previous = [...compiled.querySelectorAll('button')].find((button) =>
      button.textContent?.includes('Anterior'),
    ) as HTMLButtonElement;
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
    const compiled = create();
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
    const compiled = await render(page([pikachu]), 'error');

    expect(compiled.querySelector('.name')?.textContent).toContain('pikachu');
    expect(compiled.querySelectorAll('#pokemon-type option')).toHaveLength(1);
    expect(compiled.textContent).not.toContain('Nenhum Pokémon sincronizado.');
  });

  it('shows a miss instead of the unsynced text when types exist but the page is empty', async () => {
    const compiled = await render(page([]), ['electric']);

    expect(compiled.textContent).toContain('Nenhum Pokémon encontrado.');
    expect(compiled.textContent).not.toContain('Nenhum Pokémon sincronizado.');
  });

  it('ignores an older page response after a newer request', async () => {
    const compiled = await render(page([bulbasaur]), ['grass']);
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
    expect(compiled.querySelector('.name')?.textContent).toContain('pikachu');
    expect(compiled.textContent).not.toContain('bulbasaur');
  });

  it('ignores an older failed response after a newer request', async () => {
    const compiled = await render(page([bulbasaur]), ['grass']);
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
    expect(compiled.querySelector('.name')?.textContent).toContain('pikachu');
  });

  it('resets paging when the filter changes and disables the next page on a single page', async () => {
    const compiled = await render(page([bulbasaur], 2), ['grass', 'electric']);
    [...compiled.querySelectorAll('button')]
      .find((button) => button.textContent?.includes('Próxima'))!
      .click();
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

    const nextAgain = [...compiled.querySelectorAll('button')].find((button) =>
      button.textContent?.includes('Próxima'),
    ) as HTMLButtonElement;
    expect(nextAgain.disabled).toBe(true);
    expect(compiled.querySelector('nav')?.textContent).toContain('Página 1');
  });

  it('sends generation, resets the page, and omits it again for Todas', async () => {
    const compiled = await render(page([bulbasaur], 2), ['grass', 'electric']);
    [...compiled.querySelectorAll('button')]
      .find((button) => button.textContent?.includes('Próxima'))!
      .click();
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
    expect(compiled.querySelector('.name')?.textContent).toContain('bulbasaur');
  });

  it('loads generations 5 through 9 together for Gen 5+', async () => {
    const compiled = await render(page([bulbasaur]), ['grass']);
    TestBed.inject(GenerationSelection).select('5');
    await settle();

    const pending = http.match((candidate) => candidate.url === '/api/pokemon');
    const generations = pending
      .map((candidate) => candidate.request.params.get('generation'))
      .sort();
    expect(generations).toEqual(['5', '6', '7', '8', '9']);
    expect(pending.every((candidate) => candidate.request.params.get('page') === '0')).toBe(true);

    const snivy = {
      nationalNumber: 495,
      name: 'snivy',
      types: ['grass'],
      imageUrl: '/api/pokemon/495/image',
    };
    const chespin = {
      nationalNumber: 650,
      name: 'chespin',
      types: ['grass'],
      imageUrl: '/api/pokemon/650/image',
    };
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
    const compiled = await render(page([bulbasaur]), ['electric', 'grass']);
    const options = [...compiled.querySelectorAll('#pokemon-type option')].map(
      (option) => option.textContent,
    );

    expect(options).toEqual(['Todos os tipos', 'electric', 'grass']);
  });
});
