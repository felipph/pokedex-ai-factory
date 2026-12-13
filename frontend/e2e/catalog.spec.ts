import { expect, test } from '@playwright/test';
import { installCatalogApi } from './catalog-api';

test.describe('catálogo no browser', () => {
  let forbidden: string[];

  test.beforeEach(async ({ page }) => {
    forbidden = [];
    await installCatalogApi(page, forbidden);
    await page.goto('/');
  });

  test.afterEach(() => {
    expect(forbidden).toEqual([]);
  });

  test('lista uma página do catálogo', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Catálogo' })).toBeVisible();
    await expect(page.getByLabel('Nome ou número')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Buscar' })).toBeVisible();
    await expect(page.getByLabel('Tipo')).toBeVisible();
    await expect(page.getByRole('option', { name: 'Todos os tipos' })).toBeAttached();
    await expect(page.locator('ul.grid > li')).toHaveCount(20);
    await expect(page.getByRole('link', { name: /bulbasaur/ })).toBeVisible();
    await expect(page.getByText('Página 1')).toBeVisible();

    const sources = await page
      .locator('ul.grid img')
      .evaluateAll((images) => images.map((image) => image.getAttribute('src') ?? ''));
    expect(sources).toHaveLength(20);
    for (const source of sources) {
      expect(source.startsWith('/api/pokemon/')).toBe(true);
      expect(source.endsWith('/image')).toBe(true);
    }
  });

  test('busca pika', async ({ page }) => {
    await expect(page.locator('ul.grid > li')).toHaveCount(20);

    const search = page.waitForRequest((request) => {
      const url = new URL(request.url());
      return url.pathname === '/api/pokemon' && url.searchParams.get('q') === 'pika';
    });
    await page.getByLabel('Nome ou número').fill('pika');
    await page.getByRole('button', { name: 'Buscar' }).click();
    await search;

    await expect(page.locator('ul.grid > li')).toHaveCount(1);
    await expect(page.getByRole('link', { name: /#25/ })).toBeVisible();
    await expect(page.getByRole('link', { name: /pikachu/ })).toBeVisible();
  });

  test('filtra pelo tipo electric', async ({ page }) => {
    await expect(page.getByRole('option', { name: 'electric' })).toBeAttached();

    const filtered = page.waitForRequest((request) => {
      const url = new URL(request.url());
      return url.pathname === '/api/pokemon' && url.searchParams.get('type') === 'electric';
    });
    await page.getByLabel('Tipo').selectOption('electric');
    await filtered;

    await expect(page.locator('ul.grid > li')).toHaveCount(1);
    await expect(page.getByRole('link', { name: /pikachu/ })).toBeVisible();
    await expect(page.getByRole('link', { name: /electric/ })).toBeVisible();
  });

  test('abre o detalhe do 25 com habilidade oculta e imagem local', async ({ page }) => {
    await page.getByLabel('Nome ou número').fill('pika');
    await page.getByRole('button', { name: 'Buscar' }).click();
    await page.getByRole('link', { name: /pikachu/ }).click();

    await expect(page).toHaveURL(/\/pokemon\/25$/);
    await expect(page.getByRole('link', { name: 'Voltar' })).toBeVisible();
    await expect(page.locator('#detail-title .number')).toHaveText('#025');
    await expect(page.getByText('Geração 1')).toBeVisible();
    await expect(page.locator('#detail-title .name')).toHaveText('pikachu');
    await expect(page.getByRole('heading', { name: 'Atributos' })).toBeVisible();
    await expect(page.locator('.stat').filter({ hasText: 'PS' }).locator('dd')).toHaveText('35');
    await expect(page.getByRole('heading', { name: 'Habilidades' })).toBeVisible();
    await expect(page.locator('.abilities')).toContainText('lightning-rod');
    await expect(page.locator('.hidden')).toHaveText('Oculta');

    const image = page.locator('article img');
    await expect(image).toBeVisible();
    await expect(image).toHaveAttribute('src', '/api/pokemon/25/image');
  });

  test('sincroniza e mostra andamento e depois conclusão', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Sincronização' })).toBeVisible();
    await expect(page.getByLabel('Limite')).toBeVisible();
    await expect(page.getByText('O catálogo ainda não foi sincronizado.')).toBeVisible();

    const sync = page.getByRole('button', { name: 'Sincronizar' });
    await expect(sync).toBeEnabled();

    const started = page.waitForResponse((response) => {
      const url = new URL(response.url());
      return response.request().method() === 'POST' && url.pathname === '/api/sync';
    });
    await sync.click();
    expect((await started).status()).toBe(202);

    await expect(page.getByText('Sincronização em andamento.')).toBeVisible();
    await expect(page.locator('main.dex')).toHaveClass(/is-syncing/);
    await expect(page.getByText('Sincronização concluída.')).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('main.dex')).not.toHaveClass(/is-syncing/);
    await expect(page.getByText('20 Pokémon importados.')).toBeVisible();
  });

  test('troca o tema e filtra o catálogo pela geração', async ({ page }) => {
    await expect(page.locator('ul.grid > li')).toHaveCount(20);
    await expect(page.getByRole('group', { name: 'Geração' })).toBeVisible();
    await expect(page.locator('.led-lens')).toBeVisible();
    await expect(page.locator('main.dex')).not.toHaveAttribute('data-gen');

    const filtered = page.waitForRequest((request) => {
      const url = new URL(request.url());
      return url.pathname === '/api/pokemon' && url.searchParams.get('generation') === '2';
    });
    await page.getByLabel('Gen 2 Johto').check();
    await filtered;

    await expect(page.locator('main.dex')).toHaveAttribute('data-gen', '2');
    await expect(page.getByText('Nenhum Pokémon encontrado.')).toBeVisible();

    const restored = page.waitForRequest((request) => {
      const url = new URL(request.url());
      return (
        url.pathname === '/api/pokemon' &&
        !url.searchParams.has('generation') &&
        url.searchParams.get('q') === ''
      );
    });
    await page.getByLabel('Todas').check();
    await restored;

    await expect(page.locator('main.dex')).not.toHaveAttribute('data-gen');
    await expect(page.locator('ul.grid > li')).toHaveCount(20);
  });

  test('Gen 5+ pede as gerações 5 a 9 e mostra Unova e as seguintes', async ({ page }) => {
    const generations: string[] = [];
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (url.pathname === '/api/pokemon' && url.searchParams.has('generation')) {
        generations.push(url.searchParams.get('generation') ?? '');
      }
    });

    await page.getByLabel('Gen 5+ Unova/Moderna').check();
    await expect(page.locator('main.dex')).toHaveAttribute('data-gen', '5');
    await expect(page.getByRole('link', { name: /snivy/ })).toBeVisible();
    await expect(page.getByRole('link', { name: /chespin/ })).toBeVisible();
    await expect(page.getByRole('link', { name: /sprigatito/ })).toBeVisible();
    await expect(page.getByRole('link', { name: /bulbasaur/ })).toHaveCount(0);
    expect(generations.sort()).toEqual(['5', '6', '7', '8', '9']);
  });

  test('abre matriz, golpes e o mapa regional no detalhe', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/pokemon/25');

    await expect(page.locator('#detail-title .number')).toHaveText('#025');
    await page.getByRole('tab', { name: 'Força e fraqueza' }).click();
    await expect(page.getByRole('heading', { name: 'Fraquezas 2×' })).toBeVisible();
    await expect(page.locator('[data-type="ground"]')).toBeVisible();
    await expect(page.getByText('Nenhuma.').first()).toBeVisible();

    await page.getByRole('tab', { name: 'Golpes' }).click();
    await page.getByLabel('Buscar golpe').fill('thunder');
    await expect(page.getByRole('cell', { name: 'Thunder Shock' })).toBeVisible();
    await expect(page.getByRole('cell', { name: 'Especial' })).toBeVisible();

    await page.getByRole('tab', { name: 'Onde encontrar' }).click();
    await expect(page.locator('.map-stage.is-kanto')).toBeVisible();
    await expect(page.locator('.region-map')).toBeVisible();
    await page.locator('.place', { hasText: 'Viridian Forest' }).click();
    await expect(page.locator('.map-tip')).toHaveText('Viridian Forest · 20%');
    await expect(page.locator('.pin.is-active')).toBeVisible();

    const overflows = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
    );
    expect(overflows).toBe(false);
    const map = await page.locator('.region-map').innerHTML();
    expect(map).not.toContain('http');
  });

  test('cabe em uma tela estreita', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByRole('heading', { name: 'Pokédex' })).toBeVisible();
    await expect(page.getByLabel('Gen 5+ Unova/Moderna')).toBeVisible();
    await expect(page.locator('ul.grid > li').first()).toBeVisible();
    const overflows = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
    );
    expect(overflows).toBe(false);
  });
});
