import { expect, test, type Request } from '@playwright/test';
import { installListNavigationApi } from './list-navigation-api';

function isCatalogQuery(request: Request, expected: Record<string, string>): boolean {
  const url = new URL(request.url());
  if (url.pathname !== '/api/pokemon' || request.method() !== 'GET') {
    return false;
  }
  return Object.entries(expected).every(([key, value]) => url.searchParams.get(key) === value);
}

test.describe('navegação da lista', () => {
  let forbidden: string[];

  test.beforeEach(async ({ page }) => {
    forbidden = [];
    await installListNavigationApi(page, forbidden);
  });

  test.afterEach(() => {
    expect(forbidden).toEqual([]);
  });

  test('D2 setas, Enter e Z abrem, X volta', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('ul.dex-list > li').first()).toBeVisible();

    await page.keyboard.press('ArrowRight');
    await expect(page.locator('ul.dex-list a').first()).toHaveAttribute('aria-current', 'true');
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('ul.dex-list a').nth(1)).toHaveAttribute('aria-current', 'true');
    await expect(page).toHaveURL(/sel=2/);

    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/pokemon\/2$/);
    await expect(page.getByRole('link', { name: 'Voltar' })).toBeVisible();

    await page.keyboard.press('x');
    await expect(page).toHaveURL(/sel=2/);
    await expect(page.getByRole('heading', { name: 'Catálogo' })).toBeVisible();
    await expect(page.locator('a[href="/pokemon/2"]')).toHaveAttribute('aria-current', 'true');

    await page.keyboard.press('z');
    await expect(page).toHaveURL(/\/pokemon\/2$/);
    await page.keyboard.press('x');
    await expect(page.getByRole('heading', { name: 'Catálogo' })).toBeVisible();
    await expect(page.locator('a[href="/pokemon/2"]')).toBeInViewport();
  });

  test('D3 atalhos na busca não movem a seleção nem navegam', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('ul.dex-list > li').first()).toBeVisible();
    await page.keyboard.press('ArrowRight');
    await expect(page).toHaveURL(/sel=1/);

    const search = page.getByLabel('Nome ou número');
    await search.click();
    await search.press('z');
    await search.press('x');
    await search.press('ArrowLeft');
    await search.press('ArrowRight');
    await search.press('ArrowUp');
    await search.press('ArrowDown');
    await search.press('Backspace');

    await expect(search).toHaveValue('z');
    await expect(page).toHaveURL(/\/\?sel=1$/);
    await expect(page.locator('ul.dex-list a').first()).toHaveAttribute('aria-current', 'true');
    await expect(page.getByRole('heading', { name: 'Catálogo' })).toBeVisible();
  });

  test('D5 o deep link preenche os campos e sobrevive ao reload', async ({ page }) => {
    const deepLink = page.waitForRequest((request) =>
      isCatalogQuery(request, { q: 'pika', type: 'electric', generation: '1', page: '1' }),
    );
    await page.goto('/?q=pika&type=electric&gen=1&page=2');
    await deepLink;

    await expect(page.getByLabel('Nome ou número')).toHaveValue('pika');
    await expect(page.getByLabel('Tipo')).toHaveValue('electric');
    await expect(page.getByLabel('Gen 1 Kanto')).toBeChecked();
    await expect(page.getByText('Página 2')).toBeVisible();

    const reloaded = page.waitForRequest((request) =>
      isCatalogQuery(request, { q: 'pika', type: 'electric', generation: '1', page: '1' }),
    );
    await page.reload();
    await reloaded;

    await expect(page).toHaveURL(/q=pika/);
    await expect(page).toHaveURL(/type=electric/);
    await expect(page).toHaveURL(/gen=1/);
    await expect(page).toHaveURL(/page=2/);
    await expect(page.getByLabel('Nome ou número')).toHaveValue('pika');
    await expect(page.getByLabel('Tipo')).toHaveValue('electric');
    await expect(page.getByLabel('Gen 1 Kanto')).toBeChecked();
    await expect(page.getByText('Página 2')).toBeVisible();
  });

  test('B na lista sem histórico preserva os filtros', async ({ page }) => {
    await page.goto('/?q=pika&type=electric&gen=1&page=2&sel=25');
    await expect(page.getByLabel('Nome ou número')).toHaveValue('pika');

    await page.keyboard.press('x');

    await expect(page).toHaveURL(/q=pika/);
    await expect(page).toHaveURL(/type=electric/);
    await expect(page).toHaveURL(/gen=1/);
    await expect(page).toHaveURL(/page=2/);
    await expect(page).toHaveURL(/sel=25/);
    await expect(page.getByRole('heading', { name: 'Catálogo' })).toBeVisible();
  });

  test('D6 voltar por B e pelo histórico mantém filtros, página e o item na tela', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 900, height: 520 });
    await page.goto('/');
    await expect(page.locator('ul.dex-list > li').first()).toBeVisible();

    await page.getByLabel('Tipo').selectOption('normal');
    await expect(page).toHaveURL(/type=normal/);
    await page.getByRole('button', { name: 'Próxima' }).click();
    await expect(page).toHaveURL(/page=2/);
    await expect(page.getByText('Página 2')).toBeVisible();

    const item = page.locator('ul.dex-list a').last();
    const href = await item.getAttribute('href');
    const id = href?.match(/(\d+)/)?.[1];
    expect(id).toBeTruthy();
    await page.evaluate(() => window.scrollTo(0, 0));
    await item.click();
    await expect(page).toHaveURL(new RegExp(`/pokemon/${id}$`));

    await page.keyboard.press('x');
    await expect(page).toHaveURL(/type=normal/);
    await expect(page).toHaveURL(/page=2/);
    await expect(page).toHaveURL(new RegExp(`sel=${id}`));
    await expect(page.locator(`a[href="/pokemon/${id}"]`)).toBeInViewport();

    await page.locator(`a[href="/pokemon/${id}"]`).click();
    await expect(page).toHaveURL(new RegExp(`/pokemon/${id}$`));
    await page.goBack();
    await expect(page).toHaveURL(/type=normal/);
    await expect(page).toHaveURL(/page=2/);
    await expect(page).toHaveURL(new RegExp(`sel=${id}`));
    await expect(page.locator(`a[href="/pokemon/${id}"]`)).toBeInViewport();
  });

  test('a geração selecionada sobrevive ao reload do detalhe', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Catálogo' })).toBeVisible();
    await page.getByLabel('Gen 1 Kanto').check();
    await expect(page.locator('main.dex')).toHaveAttribute('data-gen', '1');
    await expect(page).toHaveURL(/gen=1/);

    await page.goto('/pokemon/25');
    await expect(page.locator('main.dex')).toHaveAttribute('data-gen', '1');
    await page.reload();
    await expect(page.locator('main.dex')).toHaveAttribute('data-gen', '1');
    await expect(page.locator('#detail-title .name')).toHaveText('pikachu');
  });

  test('escolher Gen 3 fora da lista → menu Pokédex → data-gen=3 e URL com gen=3', async ({
    page,
  }) => {
    await page.goto('/sync');
    await expect(page.getByRole('heading', { name: 'Sincronização' })).toBeVisible();
    await page.getByLabel('Gen 3 Hoenn').check();
    await expect(page.locator('main.dex')).toHaveAttribute('data-gen', '3');

    await page
      .getByRole('navigation', { name: 'Menu principal' })
      .getByRole('link', { name: 'Pokédex' })
      .click();

    await expect(page.getByRole('heading', { name: 'Catálogo' })).toBeVisible();
    await expect(page.locator('main.dex')).toHaveAttribute('data-gen', '3');
    await expect(page).toHaveURL(/[?&]gen=3(?:&|$)/);
    await expect(page.getByLabel('Gen 3 Hoenn')).toBeChecked();
    expect(await page.evaluate(() => localStorage.getItem('pokedex.generation'))).toBe('3');
  });

  test('storage com 3 → goto("/") → data-gen=3', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('pokedex.generation', '3');
    });
    await page.goto('/');

    await expect(page.getByRole('heading', { name: 'Catálogo' })).toBeVisible();
    await expect(page.locator('main.dex')).toHaveAttribute('data-gen', '3');
    await expect(page).toHaveURL(/[?&]gen=3(?:&|$)/);
    await expect(page.getByLabel('Gen 3 Hoenn')).toBeChecked();
  });
});
