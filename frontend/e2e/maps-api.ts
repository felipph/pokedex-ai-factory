import { Page, Route } from '@playwright/test';

const PIXEL_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

interface RegionPokemonBody {
  nationalNumber: number;
  name: string;
  imageUrl: string;
  maxChance: number;
  versionNames: string[];
}

const KANTO_POKEMON: RegionPokemonBody[] = [
  pokemon(25, 'pikachu', ['yellow']),
  pokemon(16, 'pidgey', ['red']),
];

function pokemon(nationalNumber: number, name: string, versionNames: string[]): RegionPokemonBody {
  return {
    nationalNumber,
    name,
    imageUrl: `/api/pokemon/${nationalNumber}/image`,
    maxChance: nationalNumber === 25 ? 5 : 50,
    versionNames,
  };
}

function locations(region: string) {
  if (region !== 'kanto') {
    return { region, locations: [] };
  }
  return {
    region,
    locations: [
      {
        locationArea: 'viridian-forest-area',
        pokemon: KANTO_POKEMON,
      },
    ],
  };
}

function detail(nationalNumber: number, name: string, types: string[]) {
  return {
    nationalNumber,
    name,
    types,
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
  };
}

const DETAILS: Record<string, ReturnType<typeof detail>> = {
  '25': detail(25, 'pikachu', ['electric']),
  '16': detail(16, 'pidgey', ['normal', 'flying']),
};

async function fulfillJson(route: Route, body: unknown, status = 200): Promise<void> {
  await route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });
}

export async function installMapsApi(page: Page, forbidden: string[]): Promise<void> {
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
      await fulfillJson(route, {
        state: 'IDLE',
        finishedAt: null,
        message: null,
        importedCount: null,
        phase: null,
        processed: null,
        total: null,
      });
      return;
    }

    const locationsMatch = /^\/api\/regions\/([^/]+)\/locations$/.exec(path);
    if (locationsMatch && method === 'GET') {
      await fulfillJson(route, locations(decodeURIComponent(locationsMatch[1])));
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

    const pokemonDetail = /^\/api\/pokemon\/(\d+)$/.exec(path);
    if (pokemonDetail && method === 'GET') {
      const body = DETAILS[pokemonDetail[1]];
      if (body) {
        await fulfillJson(route, body);
        return;
      }
      await fulfillJson(route, { message: 'Pokémon não encontrado.' }, 404);
      return;
    }

    if (path === '/api/pokemon/types' && method === 'GET') {
      await fulfillJson(route, ['electric', 'normal', 'flying']);
      return;
    }

    if (path === '/api/pokemon' && method === 'GET') {
      await fulfillJson(route, {
        page: 0,
        size: 20,
        totalElements: 0,
        totalPages: 0,
        items: [],
      });
      return;
    }

    await fulfillJson(route, { message: 'Não encontrado.' }, 404);
  });
}
