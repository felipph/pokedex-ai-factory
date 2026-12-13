import { expect, test } from '@playwright/test';
import { installCatalogApi } from './catalog-api';

test.describe('páginas do detalhe', () => {
  let forbidden: string[];

  test.beforeEach(async ({ page }) => {
    forbidden = [];
    await installCatalogApi(page, forbidden);
  });

  test.afterEach(() => {
    expect(forbidden).toEqual([]);
  });

  test('←/→ percorrem as 4 páginas e a URL acompanha', async ({ page }) => {
    await page.goto('/pokemon/25');
    await expect(page.getByRole('tab', { name: 'Dados' })).toHaveAttribute('aria-selected', 'true');
    await expect(page).toHaveURL(/\/pokemon\/25$/);

    await page.keyboard.press('ArrowRight');
    await expect(page).toHaveURL(/\/pokemon\/25\?page=matchups$/);
    await expect(page.getByRole('tab', { name: 'Tipos' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('heading', { name: 'Fraquezas 2×' })).toBeVisible();

    await page.keyboard.press('ArrowRight');
    await expect(page).toHaveURL(/\/pokemon\/25\?page=moves$/);
    await expect(page.getByRole('tab', { name: 'Golpes' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByLabel('Buscar golpe')).toBeVisible();

    await page.keyboard.press('ArrowRight');
    await expect(page).toHaveURL(/\/pokemon\/25\?page=encounters$/);
    await expect(page.getByRole('tab', { name: 'Encontros' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expect(page.locator('.region-map-figure img')).toBeVisible();

    await page.keyboard.press('ArrowRight');
    await expect(page).toHaveURL(/\/pokemon\/25\?page=encounters$/);
    await expect(page.getByRole('tab', { name: 'Encontros' })).toHaveAttribute(
      'aria-selected',
      'true',
    );

    await page.keyboard.press('ArrowLeft');
    await expect(page).toHaveURL(/\/pokemon\/25\?page=moves$/);
    await page.keyboard.press('ArrowLeft');
    await expect(page).toHaveURL(/\/pokemon\/25\?page=matchups$/);
    await page.keyboard.press('ArrowLeft');
    await expect(page).toHaveURL(/\/pokemon\/25$/);
    await expect(page.getByRole('tab', { name: 'Dados' })).toHaveAttribute('aria-selected', 'true');

    await page.keyboard.press('ArrowLeft');
    await expect(page).toHaveURL(/\/pokemon\/25$/);
  });

  test('o reload de /pokemon/25?page=moves mantém Golpes', async ({ page }) => {
    await page.goto('/pokemon/25?page=moves');
    await expect(page.getByRole('tab', { name: 'Golpes' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByLabel('Buscar golpe')).toBeVisible();

    await page.reload();
    await expect(page).toHaveURL(/\/pokemon\/25\?page=moves$/);
    await expect(page.getByRole('tab', { name: 'Golpes' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByLabel('Buscar golpe')).toBeVisible();
  });

  test('x e setas em Buscar golpe não navegam', async ({ page }) => {
    await page.goto('/pokemon/25?page=moves');
    const search = page.getByLabel('Buscar golpe');
    await search.click();
    await search.press('x');
    await search.press('ArrowLeft');
    await search.press('ArrowRight');

    await expect(search).toHaveValue('x');
    await expect(page).toHaveURL(/\/pokemon\/25\?page=moves$/);
    await expect(page.getByRole('tab', { name: 'Golpes' })).toHaveAttribute('aria-selected', 'true');
  });

  test('X e o botão B voltam para a lista com os filtros', async ({ page }) => {
    await page.goto('/?q=pika&type=electric');
    await page.getByLabel('Nome ou número').fill('pika');
    await page.getByRole('button', { name: 'Buscar' }).click();
    await page.getByRole('link', { name: /pikachu/ }).click();
    await expect(page.getByRole('tab', { name: 'Dados' })).toHaveAttribute('aria-selected', 'true');

    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await expect(page).toHaveURL(/\/pokemon\/25\?page=moves$/);

    await page.keyboard.press('X');
    await expect(page).toHaveURL(/\/\?q=pika&type=electric(?:&sel=\d+)?$/);
    await expect(page.getByRole('heading', { name: 'Catálogo' })).toBeVisible();

    await page.getByLabel('Nome ou número').fill('pika');
    await page.getByRole('button', { name: 'Buscar' }).click();
    await page.getByRole('link', { name: /pikachu/ }).click();
    await expect(page).toHaveURL(/\/pokemon\/25$/);
    await page.getByRole('button', { name: 'Botão B: voltar' }).click();
    await expect(page).toHaveURL(/\/\?q=pika&type=electric(?:&sel=\d+)?$/);
    await expect(page.getByRole('heading', { name: 'Catálogo' })).toBeVisible();
  });
});
