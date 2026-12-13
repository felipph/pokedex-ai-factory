import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { TestBed } from '@angular/core/testing';
import { DexControls } from '../../core/navigation/dex-controls.service';
import { DexHistory } from '../../core/navigation/dex-history.service';
import { pokemonDetail } from '../../../testing/catalog-fixtures';
import { PokemonDetail } from './pokemon-detail';

const bulbasaur = pokemonDetail();

const charizard = pokemonDetail({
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
});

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
    TestBed.inject(DexControls).listen();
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

    expect(compiled.querySelector('.number')?.textContent).toContain('#001');
    expect(compiled.querySelector('.generation')?.textContent).toContain('Geração desconhecida');
    expect(compiled.querySelector('.name')?.textContent).toContain('bulbasaur');
    expect(compiled.querySelector('.types')?.textContent).toContain('grass');
    expect(compiled.querySelector('.types')?.textContent).toContain('poison');
    const badges = [...compiled.querySelectorAll('.type-badge')];
    expect(badges.map((badge) => badge.getAttribute('data-type'))).toEqual(['grass', 'poison']);
    expect((badges[0] as HTMLElement).style.backgroundColor).not.toBe('');
    expect(labels).toEqual(['PS', 'Ataque', 'Defesa', 'Atq. Esp.', 'Def. Esp.', 'Velocidade']);
    expect(values).toEqual(['45', '49', '49', '65', '65', '45']);
    const meters = [...compiled.querySelectorAll('[role="meter"]')];
    expect(meters).toHaveLength(6);
    expect(meters[0].getAttribute('aria-valuenow')).toBe('45');
    expect(meters[0].getAttribute('aria-valuemin')).toBe('0');
    expect(meters[0].getAttribute('aria-valuemax')).toBe('255');
    expect(meters[0].getAttribute('aria-label')).toBe('PS');
    const width = (index: number) =>
      parseFloat((meters[index].querySelector('.stat-fill') as HTMLElement).style.width);
    expect(width(0)).toBeGreaterThan(0);
    expect(width(0)).toBeLessThan(width(3));
    expect(width(3)).toBeLessThan(100);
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

  it('moves between sections from the keyboard and shows empty enrichment', async () => {
    const compiled = await open('/pokemon/1');
    detailRequest(1).flush(bulbasaur);
    await settle();

    const tablist = compiled.querySelector('[role="tablist"]') as HTMLElement;
    tablist.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', bubbles: true }));
    await settle();
    expect(compiled.querySelector('[role="tab"][aria-selected="true"]')?.textContent).toContain(
      'Dados',
    );

    tablist.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    await settle();
    expect(compiled.textContent).toContain('Nenhum local de encontro.');

    (compiled.querySelector('#tab-moves') as HTMLButtonElement).click();
    await settle();
    expect(compiled.textContent).toContain('Nenhum golpe por nível.');
    expect(compiled.querySelector('#move-query')).toBeNull();

    tablist.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    await settle();
    expect(compiled.querySelector('h3')?.textContent).toContain('Atributos');
  });

  it('shows the chart, the level-up moves and the offline regional map', async () => {
    const compiled = await open('/pokemon/1');
    detailRequest(1).flush({
      ...bulbasaur,
      generation: 1,
      moves: [
        { name: 'vine-whip', level: 7, type: 'grass', power: 45, damageClass: 'physical' },
        { name: 'tackle', level: 1, type: 'normal', power: 40, damageClass: 'physical' },
        { name: 'growl', level: 1, type: null, power: null, damageClass: null },
      ],
      encounters: [
        {
          locationArea: 'pallet-town-area',
          region: 'kanto',
          versionNames: ['red', 'blue'],
          maxChance: 100,
        },
        {
          locationArea: 'viridian-forest-area',
          region: 'kanto',
          versionNames: ['yellow'],
          maxChance: 20,
        },
        {
          locationArea: 'national-park-area',
          region: 'johto',
          versionNames: ['gold'],
          maxChance: 5,
        },
      ],
      effectiveness: [
        { type: 'bug', multiplier: 4 },
        { type: 'fire', multiplier: 2 },
        { type: 'water', multiplier: 2 },
        { type: 'grass', multiplier: 0.25 },
        { type: 'ground', multiplier: 0 },
        { type: 'normal', multiplier: 1 },
      ],
    });
    await settle();

    expect(compiled.querySelector('.generation')?.textContent).toContain('Geração 1');
    expect(compiled.querySelector('.number')?.textContent).toContain('#001');

    (compiled.querySelector('#tab-matchups') as HTMLButtonElement).click();
    await settle();
    expect(compiled.textContent).toContain('Fraquezas 4×');
    expect(compiled.textContent).toContain('Nenhuma.');
    expect(compiled.textContent).not.toContain('normal');
    const bug = compiled.querySelector('[data-type="bug"]') as HTMLElement;
    expect(bug.textContent).toContain('bug');
    expect(bug.style.backgroundColor).not.toBe('');
    const weakness = [...compiled.querySelectorAll('h3')].map((heading) => heading.textContent);
    expect(weakness).toEqual([
      'Fraquezas 4×',
      'Fraquezas 2×',
      'Resistências 0,5×',
      'Resistências 0,25×',
      'Imunidades 0×',
    ]);

    (compiled.querySelector('#tab-moves') as HTMLButtonElement).click();
    await settle();
    const cells = [...compiled.querySelectorAll('tbody tr')].map((row) => row.textContent);
    expect(cells[0]).toContain('Lv. 1');
    expect(cells[0]).toContain('Growl');
    expect(cells[0]).toContain('—');
    expect(cells[1]).toContain('Tackle');
    expect(cells[1]).toContain('40');
    expect(cells[1]).toContain('Físico');
    expect(cells[2]).toContain('Vine Whip');
    expect(cells[2]).toContain('grass');

    const search = compiled.querySelector('#move-query') as HTMLInputElement;
    search.value = 'vine whip';
    search.dispatchEvent(new Event('input'));
    await settle();
    expect(compiled.querySelectorAll('tbody tr')).toHaveLength(1);
    expect(compiled.textContent).toContain('Vine Whip');
    expect(compiled.textContent).not.toContain('Tackle');

    search.value = 'zzz';
    search.dispatchEvent(new Event('input'));
    await settle();
    expect(compiled.querySelector('[role="status"]')?.textContent).toContain(
      'Nenhum golpe encontrado.',
    );

    (compiled.querySelector('#tab-encounters') as HTMLButtonElement).click();
    await settle();
    const stage = compiled.querySelector('.map-stage') as HTMLElement;
    expect(stage.classList.contains('is-kanto')).toBe(true);
    expect(stage.getAttribute('aria-label')).toContain('Kanto');
    expect(stage.innerHTML).not.toContain('http');
    expect(stage.querySelector('image')).toBeNull();
    expect(compiled.querySelectorAll('.pin')).toHaveLength(2);
    expect(compiled.textContent).toContain('Pallet Town');
    expect(compiled.textContent).toContain('Red, Blue');
    expect(compiled.textContent).toContain('100%');

    const pallet = compiled.querySelector('.place') as HTMLButtonElement;
    pallet.dispatchEvent(new MouseEvent('mouseenter'));
    await settle();
    expect(compiled.querySelector('.map-tip')?.textContent).toContain('Pallet Town');
    expect(compiled.querySelector('.map-tip')?.textContent).toContain('100%');
    expect(compiled.querySelector('.pin')?.getAttribute('aria-describedby')).toBe('map-tip');
    pallet.dispatchEvent(new MouseEvent('mouseleave'));
    await settle();
    expect(compiled.querySelector('.map-tip')).toBeNull();

    pallet.dispatchEvent(new FocusEvent('focus'));
    await settle();
    expect(compiled.querySelector('.map-tip')?.textContent).toContain('Pallet Town');
    pallet.dispatchEvent(new FocusEvent('blur'));
    await settle();
    expect(compiled.querySelector('.map-tip')).toBeNull();

    pallet.click();
    await settle();
    expect(pallet.getAttribute('aria-pressed')).toBe('true');
    expect(compiled.querySelector('.pin.is-active')).not.toBeNull();
    expect(compiled.querySelector('.map-tip')?.textContent).toContain('Pallet Town');
    pallet.click();
    await settle();
    expect(pallet.getAttribute('aria-pressed')).toBe('false');
    expect(compiled.querySelector('.map-tip')).toBeNull();

    const pin = compiled.querySelector('.pin') as HTMLButtonElement;
    pin.dispatchEvent(new MouseEvent('mouseenter'));
    await settle();
    expect(compiled.querySelector('.map-tip')?.textContent).toContain('Pallet Town');
    pin.dispatchEvent(new MouseEvent('mouseleave'));
    await settle();
    expect(compiled.querySelector('.map-tip')).toBeNull();
    pin.focus();
    await settle();
    expect(compiled.querySelector('.map-tip')).not.toBeNull();
    pin.blur();
    await settle();

    const johto = [...compiled.querySelectorAll('button')].find((button) =>
      button.textContent?.includes('Johto'),
    ) as HTMLButtonElement;
    johto.click();
    await settle();
    expect(johto.getAttribute('aria-pressed')).toBe('true');
    const fallback = compiled.querySelector('.map-stage') as HTMLElement;
    expect(fallback.classList.contains('is-fallback')).toBe(true);
    expect(fallback.classList.contains('is-kanto')).toBe(false);
    expect(compiled.textContent).toContain('National Park');
    expect(compiled.textContent).not.toContain('Pallet Town');
    expect(compiled.querySelector('.region-caption')?.textContent).toContain('Johto');
    expect(compiled.querySelectorAll('.pin')).toHaveLength(1);
  });

  it('names the only region on the map', async () => {
    const compiled = await open('/pokemon/1');
    detailRequest(1).flush({
      ...bulbasaur,
      generation: 1,
      encounters: [
        {
          locationArea: 'pallet-town-area',
          region: 'kanto',
          versionNames: ['red'],
          maxChance: 50,
        },
      ],
    });
    await settle();

    (compiled.querySelector('#tab-encounters') as HTMLButtonElement).click();
    await settle();
    expect(compiled.querySelector('.region-name')?.textContent).toContain('Kanto');
    expect(compiled.querySelector('[aria-label="Região do mapa"]')).toBeNull();
    expect(compiled.querySelector('.map-stage')?.getAttribute('aria-label')).toBe(
      'Mapa de Kanto com 1 ponto',
    );
  });

  it('opens Golpes from ?page=moves and keeps aria-controls on the selected tab', async () => {
    const compiled = await open('/pokemon/1?page=moves');
    detailRequest(1).flush(bulbasaur);
    await settle();

    expect(compiled.querySelector('[role="tab"][aria-selected="true"]')?.textContent).toContain(
      'Golpes',
    );
    expect(compiled.textContent).toContain('Nenhum golpe por nível.');
    const wired = [...compiled.querySelectorAll('[role="tab"]')].filter((tab) =>
      tab.hasAttribute('aria-controls'),
    );
    expect(wired).toHaveLength(1);
    expect(wired[0].id).toBe('tab-moves');
    expect(wired[0].getAttribute('aria-controls')).toBe('panel-moves');
    expect(compiled.querySelector('.panel')?.classList.contains('dex-page-swap')).toBe(true);
    expect(TestBed.inject(Router).url).toBe('/pokemon/1?page=moves');
  });

  it('walks the pages with left and right and replaces the url', async () => {
    const compiled = await open('/pokemon/1');
    detailRequest(1).flush(bulbasaur);
    await settle();

    const router = TestBed.inject(Router);
    const order = ['matchups', 'moves', 'encounters'] as const;
    for (const id of order) {
      const event = pressKey(document, 'ArrowRight');
      await settle();
      expect(event.defaultPrevented).toBe(true);
      expect(router.url).toBe(`/pokemon/1?page=${id}`);
      expect(router.lastSuccessfulNavigation()?.extras.replaceUrl).toBe(true);
      expect(compiled.querySelector('[role="tab"][aria-selected="true"]')?.id).toBe(`tab-${id}`);
    }

    const blockedRight = pressKey(document, 'ArrowRight');
    await settle();
    expect(blockedRight.defaultPrevented).toBe(false);
    expect(router.url).toBe('/pokemon/1?page=encounters');

    const back = ['moves', 'matchups', 'overview'] as const;
    for (const id of back) {
      const event = pressKey(document, 'ArrowLeft');
      await settle();
      expect(event.defaultPrevented).toBe(true);
      expect(compiled.querySelector('[role="tab"][aria-selected="true"]')?.id).toBe(`tab-${id}`);
    }
    expect(router.url).toBe('/pokemon/1');
    expect(router.lastSuccessfulNavigation()?.extras.replaceUrl).toBe(true);

    const blockedLeft = pressKey(document, 'ArrowLeft');
    await settle();
    expect(blockedLeft.defaultPrevented).toBe(false);
    expect(router.url).toBe('/pokemon/1');
  });

  it('does not consume up and down', async () => {
    const compiled = await open('/pokemon/1');
    detailRequest(1).flush(bulbasaur);
    await settle();

    const up = pressKey(document, 'ArrowUp');
    const down = pressKey(document, 'ArrowDown');
    await settle();

    expect(up.defaultPrevented).toBe(false);
    expect(down.defaultPrevented).toBe(false);
    expect(TestBed.inject(Router).url).toBe('/pokemon/1');
    expect(compiled.querySelector('[role="tab"][aria-selected="true"]')?.id).toBe('tab-overview');
  });

  it('does not change page when arrows are pressed inside the move search', async () => {
    const compiled = await open('/pokemon/1?page=moves');
    detailRequest(1).flush({
      ...bulbasaur,
      moves: [{ name: 'tackle', level: 1, type: 'normal', power: 40, damageClass: 'physical' }],
    });
    await settle();

    const search = compiled.querySelector('#move-query') as HTMLInputElement;
    search.focus();
    const right = pressKey(search, 'ArrowRight');
    const left = pressKey(search, 'ArrowLeft');
    await settle();

    expect(right.defaultPrevented).toBe(false);
    expect(left.defaultPrevented).toBe(false);
    expect(TestBed.inject(Router).url).toBe('/pokemon/1?page=moves');
    expect(compiled.querySelector('[role="tab"][aria-selected="true"]')?.id).toBe('tab-moves');
  });

  it('moves focus to the active tab when the d-pad changes page from the tablist', async () => {
    const compiled = await open('/pokemon/1');
    detailRequest(1).flush(bulbasaur);
    await settle();

    const current = compiled.querySelector('#tab-overview') as HTMLButtonElement;
    current.focus();
    pressKey(current, 'ArrowRight');
    await settle();
    await new Promise((resolve) => queueMicrotask(() => resolve(undefined)));

    expect(document.activeElement?.id).toBe('tab-matchups');
    expect(TestBed.inject(Router).url).toBe('/pokemon/1?page=matchups');
  });

  it('ignores arrows while the detail is still loading', async () => {
    await open('/pokemon/1');
    const event = pressKey(document, 'ArrowRight');
    expect(event.defaultPrevented).toBe(false);
    expect(TestBed.inject(Router).url).toBe('/pokemon/1');
    detailRequest(1).flush(bulbasaur);
    await settle();
  });

  it('starts at Dados when the pokemon changes, even if the next url keeps a page', async () => {
    await open('/pokemon/1?page=moves');
    detailRequest(1).flush(bulbasaur);
    await settle();

    await harness.navigateByUrl('/pokemon/6?page=encounters');
    detailRequest(6).flush(charizard);
    await settle();

    const current = harness.routeNativeElement as HTMLElement;
    const router = TestBed.inject(Router);
    expect(current.querySelector('[role="tab"][aria-selected="true"]')?.textContent).toContain(
      'Dados',
    );
    expect(current.textContent).toContain('charizard');
    expect(router.url).toBe('/pokemon/6');
    expect(router.lastSuccessfulNavigation()?.extras.replaceUrl).toBe(true);
  });

  it('calls DexHistory.back from the Voltar link and keeps href /', async () => {
    const compiled = await open('/pokemon/1');
    detailRequest(1).flush(bulbasaur);
    await settle();

    const back = vi.spyOn(TestBed.inject(DexHistory), 'back').mockImplementation(() => undefined);
    const link = compiled.querySelector('a') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe('/');

    link.dispatchEvent(
      new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true }),
    );
    expect(back).not.toHaveBeenCalled();

    link.click();
    expect(back).toHaveBeenCalledOnce();
    back.mockRestore();
  });
});

function pressKey(target: EventTarget, key: string): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  target.dispatchEvent(event);
  return event;
}
