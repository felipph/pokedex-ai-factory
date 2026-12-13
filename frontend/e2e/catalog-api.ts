import { Page, Route } from '@playwright/test';

const PIXEL_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

interface CatalogItem {
  nationalNumber: number;
  name: string;
  types: string[];
  imageUrl: string;
}

const FIRST_PAGE: CatalogItem[] = [
  item(1, 'bulbasaur', ['grass', 'poison']),
  item(2, 'ivysaur', ['grass', 'poison']),
  item(3, 'venusaur', ['grass', 'poison']),
  item(4, 'charmander', ['fire']),
  item(5, 'charmeleon', ['fire']),
  item(6, 'charizard', ['fire', 'flying']),
  item(7, 'squirtle', ['water']),
  item(8, 'wartortle', ['water']),
  item(9, 'blastoise', ['water']),
  item(10, 'caterpie', ['bug']),
  item(11, 'metapod', ['bug']),
  item(12, 'butterfree', ['bug', 'flying']),
  item(13, 'weedle', ['bug', 'poison']),
  item(14, 'kakuna', ['bug', 'poison']),
  item(15, 'beedrill', ['bug', 'poison']),
  item(16, 'pidgey', ['normal', 'flying']),
  item(17, 'pidgeotto', ['normal', 'flying']),
  item(18, 'pidgeot', ['normal', 'flying']),
  item(19, 'rattata', ['normal']),
  item(20, 'spearow', ['normal', 'flying']),
];

const PIKACHU: CatalogItem = item(25, 'pikachu', ['electric']);

const PIKACHU_DETAIL = {
  nationalNumber: 25,
  name: 'pikachu',
  types: ['electric'],
  stats: [
    { name: 'hp', value: 35 },
    { name: 'attack', value: 55 },
    { name: 'defense', value: 40 },
    { name: 'special-attack', value: 50 },
    { name: 'special-defense', value: 50 },
    { name: 'speed', value: 90 },
  ],
  abilities: [
    { name: 'static', hidden: false },
    { name: 'lightning-rod', hidden: true },
  ],
  imageUrl: '/api/pokemon/25/image',
  generation: 1,
  moves: [{ name: 'thunder-shock', level: 1, type: 'electric', power: 40, damageClass: 'special' }],
  encounters: [
    {
      locationArea: 'viridian-forest-area',
      region: 'kanto',
      versionNames: ['yellow'],
      maxChance: 20,
    },
  ],
  effectiveness: [
    { type: 'ground', multiplier: 2 },
    { type: 'electric', multiplier: 0.5 },
    { type: 'flying', multiplier: 0.5 },
    { type: 'steel', multiplier: 0.5 },
  ],
};

const TYPES = ['bug', 'electric', 'fire', 'flying', 'grass', 'normal', 'poison', 'water'];

type SyncState = 'IDLE' | 'RUNNING' | 'SUCCESS';

function item(nationalNumber: number, name: string, types: string[]): CatalogItem {
  return {
    nationalNumber,
    name,
    types,
    imageUrl: `/api/pokemon/${nationalNumber}/image`,
  };
}

function pageOf(items: CatalogItem[]) {
  return {
    page: 0,
    size: 20,
    totalElements: items.length,
    totalPages: items.length === 0 ? 0 : 1,
    items,
  };
}

function syncBody(state: SyncState) {
  const progress =
    state === 'RUNNING'
      ? { phase: 'LISTING_SPECIES', processed: 0, total: 0 }
      : { phase: null, processed: null, total: null };
  if (state === 'SUCCESS') {
    return {
      state,
      finishedAt: '2026-12-12T21:00:00.000Z',
      message: null,
      importedCount: 20,
      ...progress,
    };
  }
  return { state, finishedAt: null, message: null, importedCount: null, ...progress };
}

/** Inclusive national-number bounds. `generation` is an exact match, as on the backend. */
const GENERATION_RANGES: Record<string, [number, number]> = {
  '1': [1, 151],
  '2': [152, 251],
  '3': [252, 386],
  '4': [387, 493],
  '5': [494, 649],
  '6': [650, 721],
  '7': [722, 809],
  '8': [810, 905],
  '9': [906, 1025],
};

const LATER_GENERATIONS: CatalogItem[] = [
  item(495, 'snivy', ['grass']),
  item(650, 'chespin', ['grass']),
  item(906, 'sprigatito', ['grass']),
];

function inGeneration(nationalNumber: number, generation: string): boolean {
  if (generation === '') {
    return true;
  }
  const range = GENERATION_RANGES[generation];
  return range != null && nationalNumber >= range[0] && nationalNumber <= range[1];
}

function catalogItems(q: string, type: string, generation: string): CatalogItem[] {
  let items = q === 'pika' ? [PIKACHU] : q === '' ? [...FIRST_PAGE] : [];
  if (q === '' && type === '' && generation !== '') {
    items = [...items, ...LATER_GENERATIONS];
  }
  items = items.filter((entry) => inGeneration(entry.nationalNumber, generation));
  if (type === '') {
    return items;
  }
  if (q === '' && type === 'electric') {
    return [PIKACHU].filter((entry) => inGeneration(entry.nationalNumber, generation));
  }
  return items.filter((entry) => entry.types.includes(type));
}

async function fulfillJson(route: Route, body: unknown, status = 200): Promise<void> {
  await route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });
}

export async function installCatalogApi(page: Page, forbidden: string[]): Promise<void> {
  let syncState: SyncState = 'IDLE';

  page.on('request', (request) => {
    const url = request.url();
    if (url.includes('pokeapi.co') || url.includes('raw.githubusercontent.com')) {
      forbidden.push(url);
    }
  });

  await page.route(/pokeapi\.co|raw\.githubusercontent\.com/, (route) => route.abort());

  await page.route(/\/api\//, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    const method = request.method();

    if (path === '/api/sync' && method === 'GET') {
      await fulfillJson(route, syncBody(syncState));
      return;
    }

    if (path === '/api/sync' && method === 'POST') {
      syncState = 'SUCCESS';
      await fulfillJson(route, syncBody('RUNNING'), 202);
      return;
    }

    if (path === '/api/pokemon/types' && method === 'GET') {
      await fulfillJson(route, TYPES);
      return;
    }

    if (path === '/api/pokemon' && method === 'GET') {
      const q = url.searchParams.get('q') ?? '';
      const type = url.searchParams.get('type') ?? '';
      const generation = url.searchParams.get('generation') ?? '';
      await fulfillJson(route, pageOf(catalogItems(q, type, generation)));
      return;
    }

    const image = /^\/api\/pokemon\/(\d+)\/image$/.exec(path);
    if (image && method === 'GET') {
      await route.fulfill({
        status: 200,
        contentType: 'image/png',
        body: PIXEL_PNG,
      });
      return;
    }

    const detail = /^\/api\/pokemon\/(\d+)$/.exec(path);
    if (detail && method === 'GET') {
      if (detail[1] === '25') {
        await fulfillJson(route, PIKACHU_DETAIL);
        return;
      }
      await fulfillJson(route, { message: 'Pokémon não encontrado.' }, 404);
      return;
    }

    await fulfillJson(route, { message: 'Não encontrado.' }, 404);
  });
}
