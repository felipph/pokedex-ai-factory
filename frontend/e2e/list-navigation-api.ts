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

const TYPES = ['bug', 'electric', 'fire', 'flying', 'grass', 'normal', 'poison', 'water'];

const ROSTER: CatalogItem[] = Array.from({ length: 40 }, (_, index) => {
  const nationalNumber = index + 1;
  if (nationalNumber === 25) {
    return item(25, 'pikachu', ['electric']);
  }
  if (nationalNumber === 1) {
    return item(1, 'bulbasaur', ['grass', 'poison']);
  }
  if (nationalNumber === 2) {
    return item(2, 'ivysaur', ['grass', 'poison']);
  }
  if (nationalNumber === 3) {
    return item(3, 'venusaur', ['grass', 'poison']);
  }
  return item(nationalNumber, `mon-${nationalNumber}`, ['normal']);
});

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

function item(nationalNumber: number, name: string, types: string[]): CatalogItem {
  return {
    nationalNumber,
    name,
    types,
    imageUrl: `/api/pokemon/${nationalNumber}/image`,
  };
}

function inGeneration(nationalNumber: number, generation: string): boolean {
  if (generation === '') {
    return true;
  }
  const range = GENERATION_RANGES[generation];
  return range != null && nationalNumber >= range[0] && nationalNumber <= range[1];
}

function catalogItems(q: string, type: string, generation: string): CatalogItem[] {
  return ROSTER.filter((entry) => inGeneration(entry.nationalNumber, generation))
    .filter((entry) => q === '' || entry.name.includes(q) || String(entry.nationalNumber) === q)
    .filter((entry) => type === '' || entry.types.includes(type));
}

function pageOf(items: CatalogItem[], page: number) {
  const size = 20;
  const safePage = Number.isInteger(page) && page >= 0 ? page : 0;
  return {
    page: safePage,
    size,
    totalElements: items.length,
    totalPages: items.length === 0 ? 0 : Math.ceil(items.length / size),
    items: items.slice(safePage * size, safePage * size + size),
  };
}

function detailFor(nationalNumber: number) {
  const known = ROSTER.find((entry) => entry.nationalNumber === nationalNumber);
  return {
    nationalNumber,
    name: known?.name ?? 'missingno',
    types: known?.types ?? ['normal'],
    stats: [
      { name: 'hp', value: 35 },
      { name: 'attack', value: 55 },
      { name: 'defense', value: 40 },
      { name: 'special-attack', value: 50 },
      { name: 'special-defense', value: 50 },
      { name: 'speed', value: 90 },
    ],
    abilities: [{ name: 'static', hidden: false }],
    imageUrl: `/api/pokemon/${nationalNumber}/image`,
    generation: 1,
    moves: [],
    encounters: [],
    effectiveness: [],
  };
}

function syncBody() {
  return {
    state: 'IDLE',
    finishedAt: null,
    message: null,
    importedCount: null,
    phase: null,
    processed: null,
    total: null,
  };
}

async function fulfillJson(route: Route, body: unknown, status = 200): Promise<void> {
  await route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });
}

export async function installListNavigationApi(page: Page, forbidden: string[]): Promise<void> {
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
      await fulfillJson(route, syncBody());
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
      const pageNumber = Number(url.searchParams.get('page') ?? '0');
      await fulfillJson(route, pageOf(catalogItems(q, type, generation), pageNumber));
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
      await fulfillJson(route, detailFor(Number(detail[1])));
      return;
    }

    await fulfillJson(route, { message: 'Não encontrado.' }, 404);
  });
}
