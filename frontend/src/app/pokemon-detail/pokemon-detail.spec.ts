import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { TestBed } from '@angular/core/testing';
import { PokemonDetail as PokemonDetailData } from '../core/pokemon-api.service';
import { PokemonDetail } from './pokemon-detail';

const bulbasaur: PokemonDetailData = {
  nationalNumber: 1,
  name: 'bulbasaur',
  types: ['grass', 'poison'],
  stats: [
    { name: 'hp', value: 45 },
    { name: 'attack', value: 49 },
    { name: 'defense', value: 49 },
    { name: 'special-attack', value: 65 },
    { name: 'special-defense', value: 65 },
    { name: 'speed', value: 45 },
  ],
  abilities: [
    { name: 'overgrow', hidden: false },
    { name: 'chlorophyll', hidden: true },
  ],
  imageUrl: '/api/pokemon/1/image',
};

const charizard: PokemonDetailData = {
  nationalNumber: 6,
  name: 'charizard',
  types: ['fire', 'flying'],
  stats: [
    { name: 'hp', value: 78 },
    { name: 'attack', value: 84 },
    { name: 'defense', value: 78 },
    { name: 'special-attack', value: 109 },
    { name: 'special-defense', value: 85 },
    { name: 'speed', value: 100 },
  ],
  abilities: [
    { name: 'blaze', hidden: false },
    { name: 'solar-power', hidden: true },
  ],
  imageUrl: '/api/pokemon/6/image',
};

describe('PokemonDetail', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([{ path: 'pokemon/:nationalNumber', component: PokemonDetail }]),
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  function detailRequest(nationalNumber: number) {
    return http.expectOne(
      (candidate) =>
        candidate.method === 'GET' && candidate.url === `/api/pokemon/${nationalNumber}`,
    );
  }

  async function open(url: string): Promise<HTMLElement> {
    harness = await RouterTestingHarness.create(url);
    const compiled = harness.routeNativeElement;
    expect(compiled).not.toBeNull();
    return compiled!;
  }

  async function settle(): Promise<void> {
    await harness.fixture.whenStable();
  }

  it('shows a loading status before the pokemon responds', async () => {
    const compiled = await open('/pokemon/1');

    expect(compiled.querySelector('[role="status"]')?.textContent).toContain('Carregando Pokémon.');
    expect(compiled.querySelector('section')?.getAttribute('aria-busy')).toBe('true');
    expect(compiled.querySelector('img')).toBeNull();
    expect(compiled.querySelector('a')?.textContent).toContain('Voltar');

    detailRequest(1).flush(bulbasaur);
    await settle();
  });

  it('renders portuguese stat labels, english names and the local image', async () => {
    const compiled = await open('/pokemon/1');
    const request = detailRequest(1);
    expect(request.request.url).toBe('/api/pokemon/1');
    request.flush(bulbasaur);
    await settle();

    const image = compiled.querySelector('img') as HTMLImageElement;
    const labels = [...compiled.querySelectorAll('dt')].map((term) => term.textContent?.trim());
    const values = [...compiled.querySelectorAll('dd')].map((value) => value.textContent?.trim());
    const abilities = [...compiled.querySelectorAll('.abilities li')];
    const back = compiled.querySelector('a') as HTMLAnchorElement;

    expect(compiled.querySelector('.number')?.textContent).toContain('#1');
    expect(compiled.querySelector('.name')?.textContent).toContain('bulbasaur');
    expect(compiled.querySelector('.types')?.textContent).toContain('grass');
    expect(compiled.querySelector('.types')?.textContent).toContain('poison');
    const badges = [...compiled.querySelectorAll('.type-badge')];
    expect(badges.map((badge) => badge.getAttribute('data-type'))).toEqual(['grass', 'poison']);
    expect((badges[0] as HTMLElement).style.backgroundColor).not.toBe('');
    expect(labels).toEqual([
      'PS',
      'Ataque',
      'Defesa',
      'Ataque Especial',
      'Defesa Especial',
      'Velocidade',
    ]);
    expect(values).toEqual(['45', '49', '49', '65', '65', '45']);
    expect(compiled.textContent).not.toContain('special-attack');
    expect(compiled.textContent).not.toContain('special-defense');
    expect(abilities[0].textContent).toContain('overgrow');
    expect(abilities[0].textContent).not.toContain('Oculta');
    expect(abilities[1].textContent).toContain('chlorophyll');
    expect(abilities[1].querySelector('.hidden')?.textContent).toContain('Oculta');
    expect(image.getAttribute('src')).toBe('/api/pokemon/1/image');
    expect(image.getAttribute('src')).not.toContain('pokeapi');
    expect(image.getAttribute('src')).not.toContain('githubusercontent');
    expect(image.getAttribute('alt')).toBe('');
    expect(back.getAttribute('href')).toBe('/');
    expect(back.textContent).toContain('Voltar');
    expect(compiled.querySelector('section')?.getAttribute('aria-busy')).toBe('false');
    http.expectNone((candidate) => candidate.url.includes('/image'));
  });

  it('renders Pokémon não encontrado when the detail responds 404', async () => {
    const compiled = await open('/pokemon/999');
    detailRequest(999).flush(
      { message: 'Pokémon não encontrado.' },
      { status: 404, statusText: 'Not Found' },
    );
    await settle();

    expect(compiled.querySelector('[role="status"]')?.textContent).toContain(
      'Pokémon não encontrado.',
    );
    expect(compiled.textContent).not.toContain('Não foi possível carregar o Pokémon.');
    expect(compiled.querySelector('img')).toBeNull();
    expect(compiled.querySelector('a')?.getAttribute('href')).toBe('/');
    http.expectNone(
      (candidate) =>
        candidate.url.includes('pokeapi') || candidate.url.includes('githubusercontent'),
    );
  });

  it('renders Pokémon não encontrado without a request when the number is absent', async () => {
    const compiled = await open('/pokemon/abc');
    expect(compiled.querySelector('[role="status"]')?.textContent).toContain(
      'Pokémon não encontrado.',
    );
    expect(compiled.querySelector('img')).toBeNull();
    http.expectNone(() => true);

    for (const url of ['/pokemon/0', '/pokemon/01']) {
      await harness.navigateByUrl(url);
      await settle();
      const current = harness.routeNativeElement as HTMLElement;

      expect(current.querySelector('[role="status"]')?.textContent).toContain(
        'Pokémon não encontrado.',
      );
      expect(current.querySelector('img')).toBeNull();
      http.expectNone(() => true);
    }
  });

  it('shows a load error without calling the missing-pokemon copy', async () => {
    const compiled = await open('/pokemon/1');
    detailRequest(1).flush({ message: 'falha' }, { status: 500, statusText: 'Server Error' });
    await settle();

    expect(compiled.querySelector('[role="alert"]')?.textContent).toContain(
      'Não foi possível carregar o Pokémon.',
    );
    expect(compiled.textContent).not.toContain('Pokémon não encontrado.');
    expect(compiled.querySelector('img')).toBeNull();
    expect(compiled.querySelector('section')?.getAttribute('aria-busy')).toBe('false');
  });

  it('drops the loaded pokemon when the route number is no longer an integer', async () => {
    const compiled = await open('/pokemon/1');
    detailRequest(1).flush(bulbasaur);
    await settle();
    expect(compiled.querySelector('.name')?.textContent).toContain('bulbasaur');

    await harness.navigateByUrl('/pokemon/abc');
    await settle();
    const current = harness.routeNativeElement as HTMLElement;

    expect(current.textContent).toContain('Pokémon não encontrado.');
    expect(current.textContent).not.toContain('bulbasaur');
    expect(current.querySelector('img')).toBeNull();
    http.expectNone(() => true);
  });

  it('ignores an older detail response after a newer request', async () => {
    await open('/pokemon/1');
    detailRequest(1).flush(bulbasaur);
    await settle();

    await harness.navigateByUrl('/pokemon/25');
    await harness.navigateByUrl('/pokemon/6');

    const pending = http.match((candidate) => candidate.url.startsWith('/api/pokemon/'));
    expect(pending.map((request) => request.request.url)).toEqual([
      '/api/pokemon/25',
      '/api/pokemon/6',
    ]);
    pending[0].flush({ ...bulbasaur, name: 'pikachu', nationalNumber: 25 });
    await settle();
    expect(harness.routeNativeElement?.textContent).toContain('Carregando Pokémon.');

    pending[1].flush(charizard);
    await settle();
    const current = harness.routeNativeElement as HTMLElement;
    expect(current.textContent).toContain('charizard');
    expect(current.textContent).not.toContain('pikachu');
    expect(current.textContent).not.toContain('bulbasaur');
    expect(current.querySelector('img')?.getAttribute('src')).toBe('/api/pokemon/6/image');
  });

  it('ignores an older failed response after a newer request', async () => {
    await open('/pokemon/1');
    detailRequest(1).flush(bulbasaur);
    await settle();

    await harness.navigateByUrl('/pokemon/25');
    await harness.navigateByUrl('/pokemon/6');

    const pending = http.match((candidate) => candidate.url.startsWith('/api/pokemon/'));
    pending[0].flush(null, { status: 500, statusText: 'Server Error' });
    await settle();
    expect(harness.routeNativeElement?.textContent).not.toContain(
      'Não foi possível carregar o Pokémon.',
    );

    pending[1].flush(charizard);
    await settle();
    expect(harness.routeNativeElement?.textContent).toContain('charizard');
    expect(harness.routeNativeElement?.querySelector('[role="alert"]')).toBeNull();
  });
});
