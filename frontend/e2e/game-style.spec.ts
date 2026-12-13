import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { installCatalogApi } from './catalog-api';

const OPTIONS = [
  { label: 'Todas', style: 'bw', gen: null, shot: 'bw' },
  { label: 'Gen 1 Kanto', style: 'rby', gen: '1', shot: 'rby' },
  { label: 'Gen 2 Johto', style: 'gsc', gen: '2', shot: 'gsc' },
  { label: 'Gen 3 Hoenn', style: 'rse', gen: '3', shot: 'rse' },
  { label: 'Gen 4 Sinnoh', style: 'dppt', gen: '4', shot: 'dppt' },
  { label: 'Gen 5+ Unova/Moderna', style: 'bw', gen: '5', shot: null },
] as const;

const STYLES = [
  { label: 'Gen 1 Kanto', style: 'rby' },
  { label: 'Gen 2 Johto', style: 'gsc' },
  { label: 'Gen 3 Hoenn', style: 'rse' },
  { label: 'Gen 4 Sinnoh', style: 'dppt' },
  { label: 'Todas', style: 'bw' },
] as const;

interface CatalogItem {
  nationalNumber: number;
  name: string;
  types: string[];
  imageUrl: string;
}

const ROSTER: CatalogItem[] = [
  item(1, 'bulbasaur', ['grass', 'poison']),
  item(2, 'ivysaur', ['grass', 'poison']),
  item(4, 'charmander', ['fire']),
  item(7, 'squirtle', ['water']),
  item(25, 'pikachu', ['electric']),
  item(39, 'jigglypuff', ['normal']),
];

function item(nationalNumber: number, name: string, types: string[]): CatalogItem {
  return {
    nationalNumber,
    name,
    types,
    imageUrl: `/api/pokemon/${nationalNumber}/image`,
  };
}

async function blur(page: Page): Promise<void> {
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  });
}

async function columns(page: Page): Promise<string> {
  return page.locator('ul.dex-list').evaluate((list) => getComputedStyle(list).gridTemplateColumns);
}

async function overflows(page: Page): Promise<boolean> {
  return page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
  );
}

async function choose(page: Page, label: string): Promise<void> {
  const input = page.getByLabel(label);
  const already = await input.isChecked();
  const listed = already
    ? Promise.resolve(null)
    : page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname === '/api/pokemon' &&
          response.request().method() === 'GET',
      );
  await input.check();
  await listed;
  await expect(page.locator('ul.dex-list')).toBeVisible();
}

async function shot(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  const png = await page
    .locator('main.dex')
    .screenshot({ path: testInfo.outputPath(`${name}.png`) });
  await testInfo.attach(name, { body: png, contentType: 'image/png' });
}

function channel(value: number): number {
  const scaled = value / 255;
  return scaled <= 0.03928 ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4;
}

function luminance(color: string): number {
  const match = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (match == null) {
    throw new Error(`cor inesperada: ${color}`);
  }
  return (
    0.2126 * channel(Number(match[1])) +
    0.7152 * channel(Number(match[2])) +
    0.0722 * channel(Number(match[3]))
  );
}

function contrastRatio(foreground: string, background: string): number {
  const lighter = Math.max(luminance(foreground), luminance(background));
  const darker = Math.min(luminance(foreground), luminance(background));
  return (lighter + 0.05) / (darker + 0.05);
}

test.describe('estilos de jogo', () => {
  let forbidden: string[];

  test.beforeEach(async ({ page }) => {
    forbidden = [];
    await installCatalogApi(page, forbidden);
    await page.route('**/api/pokemon*', async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.pathname !== '/api/pokemon' || request.method() !== 'GET') {
        await route.fallback();
        return;
      }
      const generation = url.searchParams.get('generation') ?? '';
      const later = ['6', '7', '8', '9'].includes(generation);
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          page: Number(url.searchParams.get('page') ?? '0'),
          size: 20,
          totalElements: later ? 0 : 160,
          totalPages: later ? 0 : 8,
          items: later ? [] : ROSTER,
        }),
      });
    });
    await page.route('**/api/regions/*/locations', async (route) => {
      const region = new URL(route.request().url()).pathname.split('/').at(-2) ?? 'kanto';
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          region,
          locations:
            region === 'kanto'
              ? [
                  {
                    locationArea: 'viridian-forest-area',
                    pokemon: [
                      {
                        nationalNumber: 25,
                        name: 'pikachu',
                        imageUrl: '/api/pokemon/25/image',
                        maxChance: 5,
                        versionNames: ['yellow'],
                      },
                    ],
                  },
                ]
              : [],
        }),
      });
    });
  });

  test.afterEach(() => {
    expect(forbidden).toEqual([]);
  });

  test('data-style, layout entre rby e bw, viewport 390 e setas no rby', async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/');
    await expect(page.locator('ul.dex-list > li').first()).toBeVisible();

    let rbyColumns = '';
    let bwColumns = '';

    for (const option of OPTIONS) {
      await choose(page, option.label);
      await expect(page.locator('main.dex')).toHaveAttribute('data-style', option.style);
      if (option.gen == null) {
        await expect(page.locator('main.dex')).not.toHaveAttribute('data-gen');
      } else {
        await expect(page.locator('main.dex')).toHaveAttribute('data-gen', option.gen);
      }
      await blur(page);
      await page.keyboard.press('ArrowRight');
      await expect(page.locator('ul.dex-list a').first()).toHaveAttribute('aria-current', 'true');

      const tracks = await columns(page);
      if (option.style === 'rby') {
        rbyColumns = tracks;
        await expect(page.locator('ul.dex-list img').first()).toBeHidden();
        await expect(page.locator('.dex-list-preview')).toBeHidden();
      }
      if (option.label === 'Todas') {
        bwColumns = tracks;
        await expect(page.locator('ul.dex-list img').first()).toBeVisible();
        await expect(page.locator('.dex-list-preview')).toBeHidden();
      }
      if (option.style === 'gsc' || option.style === 'rse' || option.style === 'dppt') {
        await expect(page.locator('.dex-list-preview')).toBeVisible();
        await expect(page.locator('.dex-list-preview img')).toBeVisible();
      }
      if (option.style === 'gsc') {
        const colors = await page.locator('.dex-list-preview .dex-list-number').evaluate((node) => {
          const preview = node.closest('.dex-list-preview');
          return {
            color: getComputedStyle(node).color,
            background: preview == null ? '' : getComputedStyle(preview).backgroundColor,
          };
        });
        expect(contrastRatio(colors.color, colors.background)).toBeGreaterThanOrEqual(4.5);
      }
      if (option.style === 'dppt') {
        expect(tracks.split(' ').filter((track) => track.length > 0)).toHaveLength(3);
      }
      if (option.style === 'gsc' || option.style === 'rse') {
        await expect(page.locator('ul.dex-list img').first()).toBeHidden();
      }
      if (option.shot != null) {
        await shot(page, testInfo, option.shot);
      }
    }

    expect(rbyColumns).not.toBe(bwColumns);
    expect(rbyColumns.split(' ').filter((track) => track.length > 0)).toHaveLength(1);
    expect(bwColumns.split(' ').filter((track) => track.length > 0).length).toBeGreaterThan(1);

    await page.setViewportSize({ width: 390, height: 844 });
    for (const option of OPTIONS) {
      await choose(page, option.label);
      await expect(page.locator('main.dex')).toHaveAttribute('data-style', option.style);
      expect(await overflows(page)).toBe(false);
    }

    await page.setViewportSize({ width: 1280, height: 900 });
    await choose(page, 'Gen 1 Kanto');
    await expect(page.locator('main.dex')).toHaveAttribute('data-style', 'rby');
    await blur(page);
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('ul.dex-list a').first()).toHaveAttribute('aria-current', 'true');
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('ul.dex-list a').nth(1)).toHaveAttribute('aria-current', 'true');
    await expect(page).toHaveURL(/sel=2/);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/pokemon\/2$/);
  });

  test('detalhe, mapas e sync acompanham o estilo sem overflow', async ({ page }, testInfo) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1280, height: 900 });

    for (const option of STYLES) {
      await page.goto('/');
      await choose(page, option.label);
      await page.goto('/pokemon/25');
      await expect(page.locator('main.dex')).toHaveAttribute('data-style', option.style);
      await expect(page.locator('[role="meter"]').first()).toBeVisible();
      await expect(page.locator('.dex-page-indicator')).toHaveText('1/4');
      await shot(page, testInfo, `${option.style}-detail-1`);

      await blur(page);
      await page.keyboard.press('ArrowRight');
      await expect(page.locator('.dex-page-indicator')).toHaveText('2/4');
      await expect(page.getByRole('heading', { name: 'Fraquezas 2×' })).toBeVisible();
      await shot(page, testInfo, `${option.style}-detail-2`);

      await page.keyboard.press('ArrowRight');
      await expect(page.locator('.dex-page-indicator')).toHaveText('3/4');
      await expect(page.getByRole('cell', { name: 'Thunder Shock' })).toBeVisible();
      await shot(page, testInfo, `${option.style}-detail-3`);

      await page.keyboard.press('ArrowRight');
      await expect(page.locator('.dex-page-indicator')).toHaveText('4/4');
      await expect(page.locator('.region-map-figure img, .region-map-unavailable')).toBeVisible();
      await expect(page.getByText('Viridian Forest')).toBeVisible();
      await shot(page, testInfo, `${option.style}-detail-4`);

      await page.goto('/maps/kanto');
      await expect(page.locator('main.dex')).toHaveAttribute('data-style', option.style);
      await expect(page.locator('a.pokemon-link[aria-current="true"]')).toBeVisible();
      await expect(page.locator('.region-map-figure img, .region-map-unavailable')).toBeVisible();
      await shot(page, testInfo, `${option.style}-maps`);

      await page.goto('/sync');
      await expect(page.locator('main.dex')).toHaveAttribute('data-style', option.style);
      await expect(page.getByRole('heading', { name: 'Sincronização' })).toBeVisible();
      await expect(page.getByLabel('Limite')).toBeVisible();
      await shot(page, testInfo, `${option.style}-sync`);

      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto('/maps/kanto');
      await expect(page.locator('main.dex')).toHaveAttribute('data-style', option.style);
      await expect(page.locator('.region-map-figure img, .region-map-unavailable')).toBeVisible();
      expect(await overflows(page)).toBe(false);

      await page.goto('/sync');
      await expect(page.getByLabel('Limite')).toBeVisible();
      expect(await overflows(page)).toBe(false);
      await page.setViewportSize({ width: 1280, height: 900 });
    }
  });
});
