import { expect, test, type Page } from '@playwright/test';
import { installCatalogApi } from './catalog-api';

const PAD_BUTTONS = [
  'Cima',
  'Baixo',
  'Esquerda',
  'Direita',
  'Botão A: abrir ou confirmar',
  'Botão B: voltar',
] as const;

test.describe('shell de navegação', () => {
  let forbidden: string[];

  test.beforeEach(async ({ page }) => {
    forbidden = [];
    await installCatalogApi(page, forbidden);
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Catálogo' })).toBeVisible();
  });

  test.afterEach(() => {
    expect(forbidden).toEqual([]);
  });

  test('D1 o menu leva às rotas', async ({ page }) => {
    const menu = page.getByRole('navigation', { name: 'Menu principal' });
    await expect(menu.getByRole('link', { name: 'Pokédex' })).toHaveAttribute('href', '/');
    await expect(menu.getByRole('link', { name: 'Mapas' })).toHaveAttribute('href', '/maps/kanto');
    await expect(menu.getByRole('link', { name: 'Sync' })).toHaveAttribute('href', '/sync');
    await expect(menu.getByRole('link', { name: 'Pokédex' })).toHaveAttribute(
      'aria-current',
      'page',
    );

    await menu.getByRole('link', { name: 'Sync' }).click();
    await expect(page).toHaveURL(/\/sync$/);
    await expect(page.getByRole('heading', { name: 'Sincronização' })).toBeVisible();
    await expect(menu.getByRole('link', { name: 'Sync' })).toHaveAttribute('aria-current', 'page');

    await menu.getByRole('link', { name: 'Pokédex' }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('heading', { name: 'Catálogo' })).toBeVisible();
    await expect(menu.getByRole('link', { name: 'Pokédex' })).toHaveAttribute(
      'aria-current',
      'page',
    );

    await menu.getByRole('link', { name: 'Mapas' }).click();
    await expect(page).toHaveURL(/\/maps\/kanto$/);
    await expect(page.getByRole('heading', { name: 'Mapas' })).toBeVisible();
    await expect(menu.getByRole('link', { name: 'Mapas' })).toHaveAttribute('aria-current', 'page');
  });

  test('D4 o botão B no detalhe volta para a lista', async ({ page }) => {
    await page.getByRole('link', { name: /bulbasaur/ }).click();
    await expect(page).toHaveURL(/\/pokemon\/1$/);
    await expect(page.getByRole('link', { name: 'Voltar' })).toBeVisible();

    await page.getByRole('button', { name: 'Botão B: voltar' }).click();
    await expect(page).toHaveURL(/\/\?sel=1$/);
    await expect(page.getByRole('heading', { name: 'Catálogo' })).toBeVisible();
    await expect(page.locator('a[href="/pokemon/1"]')).toHaveAttribute('aria-current', 'true');

    await page.goForward();
    await expect(page).toHaveURL(/\/pokemon\/1$/);
  });

  test('D3 atalhos na busca não navegam', async ({ page }) => {
    const search = page.getByLabel('Nome ou número');
    await search.click();
    await search.press('x');
    await search.press('z');
    await expect(search).toHaveValue('xz');

    await search.press('ArrowLeft');
    await search.press('ArrowRight');
    await search.press('ArrowUp');
    await search.press('ArrowDown');
    await search.press('Backspace');

    await expect(search).toHaveValue('x');
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('heading', { name: 'Catálogo' })).toBeVisible();
  });

  test('D7 a transição da página dura no máximo 300ms', async ({ page }) => {
    const timing = await pageTiming(page);
    expect(timing.name).toContain('dex-page-in');
    const seconds = toSeconds(timing.duration);
    expect(seconds).toBeGreaterThan(0);
    expect(seconds).toBeLessThanOrEqual(0.3);
  });

  test('D8 os controles do pad são focáveis', async ({ page }) => {
    for (const name of PAD_BUTTONS) {
      const button = page.getByRole('button', { name });
      await expect(button).toBeVisible();
      await button.focus();
      await expect(button).toBeFocused();
    }
  });

  test.describe('movimento reduzido', () => {
    test.use({ reducedMotion: 'reduce' });

    test('D7 a transição vira none com prefers-reduced-motion', async ({ page }) => {
      const timing = await pageTiming(page);
      const stopped = timing.name === 'none' || toSeconds(timing.duration) === 0;
      expect(stopped).toBe(true);
    });
  });
});

async function pageTiming(page: Page): Promise<{ name: string; duration: string }> {
  return page
    .locator('.dex-page')
    .first()
    .evaluate((element) => {
      const style = getComputedStyle(element);
      return { name: style.animationName, duration: style.animationDuration };
    });
}

function toSeconds(duration: string): number {
  const value = Number.parseFloat(duration);
  return duration.trim().endsWith('ms') ? value / 1000 : value;
}
