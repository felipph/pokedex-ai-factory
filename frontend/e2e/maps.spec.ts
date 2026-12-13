import { expect, test } from '@playwright/test';
import { installMapsApi } from './maps-api';

test.describe('mapas regionais', () => {
  let forbidden: string[];

  test.beforeEach(async ({ page }) => {
    forbidden = [];
    await installMapsApi(page, forbidden);
  });

  test.afterEach(() => {
    expect(forbidden).toEqual([]);
  });

  test('A5 mostra o mapa, os locais e abre o detalhe pelo clique e por ↓+Enter', async ({
    page,
  }) => {
    await page.goto('/maps/kanto');

    const map = page.locator('.region-map-figure img');
    await expect(map).toBeVisible();
    await expect(map).toHaveAttribute('src', /\/maps\/kanto\.webp$/);
    await expect(page.getByText('Fonte: Bulbapedia')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Viridian Forest' })).toBeVisible();

    const pikachu = page.getByRole('link', { name: /#025\s+pikachu/ });
    await expect(pikachu).toBeVisible();
    await expect(page.getByRole('link', { name: /#016\s+pidgey/ })).toBeVisible();

    await pikachu.click();
    await expect(page).toHaveURL(/\/pokemon\/25$/);
    await expect(page.getByRole('heading', { name: /pikachu/ })).toBeVisible();

    await page.goBack();
    await expect(page).toHaveURL(/\/maps\/kanto$/);
    await expect(page.getByRole('link', { name: /#025\s+pikachu/ })).toBeVisible();

    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/pokemon\/16$/);
    await expect(page.getByRole('heading', { name: /pidgey/ })).toBeVisible();
  });

  test('o seletor troca a região e a região vazia avisa que não há encontros', async ({ page }) => {
    await page.goto('/maps/kanto');
    await expect(page.getByRole('link', { name: /pikachu/ })).toBeVisible();

    const regions = page.getByRole('navigation', { name: 'Regiões' });
    await expect(regions.getByRole('link', { name: 'Kanto' })).toHaveAttribute(
      'aria-current',
      'page',
    );

    await regions.getByRole('link', { name: 'Johto' }).click();
    await expect(page).toHaveURL(/\/maps\/johto$/);
    await expect(regions.getByRole('link', { name: 'Johto' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expect(page.getByText('Nenhum encontro desta região no catálogo local.')).toBeVisible();
    await expect(page.getByRole('link', { name: /pikachu/ })).toHaveCount(0);
    await expect(page.locator('.region-map-figure img')).toHaveAttribute(
      'src',
      /\/maps\/johto\.webp$/,
    );
  });

  test('A7 mantém a lista quando a imagem do mapa falha', async ({ page }) => {
    await page.route('**/maps/kanto.*', (route) => route.fulfill({ status: 404, body: '' }));
    await page.goto('/maps/kanto');

    await expect(page.getByText('Mapa indisponível.')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Viridian Forest' })).toBeVisible();
    await expect(page.getByRole('link', { name: /#025\s+pikachu/ })).toBeVisible();
    await expect(page.locator('.region-map-figure img')).toHaveCount(0);
  });

  test('viewport 390 coloca a lista abaixo do mapa sem overflow horizontal', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/maps/kanto');
    await expect(page.getByRole('link', { name: /pikachu/ })).toBeVisible();

    const map = await page.locator('.region-map-figure').boundingBox();
    const list = await page.locator('.region-map-list').boundingBox();
    expect(map).not.toBeNull();
    expect(list).not.toBeNull();
    expect(list!.y).toBeGreaterThan(map!.y);

    const overflows = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
    );
    expect(overflows).toBe(false);
  });

  test('D1 o menu Mapas abre /maps/kanto', async ({ page }) => {
    await page.goto('/sync');
    await expect(page.getByRole('heading', { name: 'Sincronização' })).toBeVisible();

    await page
      .getByRole('navigation', { name: 'Menu principal' })
      .getByRole('link', { name: 'Mapas' })
      .click();
    await expect(page).toHaveURL(/\/maps\/kanto$/);
    await expect(page.getByRole('heading', { name: 'Mapas' })).toBeVisible();
    await expect(page.locator('.region-map-figure img')).toBeVisible();
    await expect(
      page.getByRole('navigation', { name: 'Menu principal' }).getByRole('link', { name: 'Mapas' }),
    ).toHaveAttribute('aria-current', 'page');
  });
});
