import { mkdir } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { installCatalogApi } from './catalog-api';

const SHOTS = '/tmp/pkx-34-styles';

const OPTIONS = [
  { label: 'Todas', style: 'bw', gen: null, shot: 'bw' },
  { label: 'Gen 1 Kanto', style: 'rby', gen: '1', shot: 'rby' },
  { label: 'Gen 2 Johto', style: 'gsc', gen: '2', shot: 'gsc' },
  { label: 'Gen 3 Hoenn', style: 'rse', gen: '3', shot: 'rse' },
  { label: 'Gen 4 Sinnoh', style: 'dppt', gen: '4', shot: 'dppt' },
  { label: 'Gen 5+ Unova/Moderna', style: 'bw', gen: '5', shot: null },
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
  return page
    .locator('ul.dex-list')
    .evaluate((list) => getComputedStyle(list).gridTemplateColumns);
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
  });

  test.afterEach(() => {
    expect(forbidden).toEqual([]);
  });

  test('data-style, layout entre rby e bw, viewport 390 e setas no rby', async ({ page }) => {
    await mkdir(SHOTS, { recursive: true });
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
      if (option.style === 'dppt') {
        expect(tracks.split(' ').filter((track) => track.length > 0)).toHaveLength(3);
      }
      if (option.style === 'gsc' || option.style === 'rse') {
        await expect(page.locator('ul.dex-list img').first()).toBeHidden();
      }
      if (option.shot != null) {
        await page.locator('main.dex').screenshot({ path: `${SHOTS}/${option.shot}.png` });
      }
    }

    expect(rbyColumns).not.toBe(bwColumns);
    expect(rbyColumns.split(' ').filter((track) => track.length > 0)).toHaveLength(1);
    expect(bwColumns.split(' ').filter((track) => track.length > 0).length).toBeGreaterThan(1);

    await page.setViewportSize({ width: 390, height: 844 });
    for (const option of OPTIONS) {
      await choose(page, option.label);
      await expect(page.locator('main.dex')).toHaveAttribute('data-style', option.style);
      const overflows = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
      );
      expect(overflows).toBe(false);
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
});
