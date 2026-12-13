import { expect, test } from '@playwright/test';
import { idleSync, installSyncApi, runningSync, successSync } from './sync-api';

const syncLink = 'Sincronização em andamento. Abrir Sync.';

test.describe('sincronização', () => {
  test('sincroniza e mostra andamento e depois conclusão', async ({ page }) => {
    const forbidden: string[] = [];
    await installSyncApi(page, forbidden, {
      gets: [
        idleSync,
        runningSync('FETCHING_POKEMON', 5, 20),
        runningSync('FETCHING_POKEMON', 10, 20),
        successSync,
      ],
      post: { status: 202, body: runningSync('FETCHING_POKEMON', 0, 20) },
    });
    await page.goto('/sync');

    await expect(page.getByRole('heading', { name: 'Sincronização' })).toBeVisible();
    await expect(page.getByLabel('Limite')).toBeVisible();
    await expect(page.getByText('O catálogo ainda não foi sincronizado.')).toBeVisible();

    const sync = page.getByRole('button', { name: 'Sincronizar' });
    await expect(sync).toBeEnabled();
    const bar = page.getByRole('progressbar', { name: 'Progresso da sincronização' });

    const started = page.waitForResponse((response) => {
      const url = new URL(response.url());
      return response.request().method() === 'POST' && url.pathname === '/api/sync';
    });
    await sync.click();
    expect((await started).status()).toBe(202);

    await expect(page.getByText('Sincronização em andamento: Baixando Pokémon.')).toBeVisible();
    await expect(page.getByText('0% (0 de 20)')).toBeVisible();
    await expect(bar).toHaveAttribute('aria-valuenow', '0');
    await expect(page.locator('main.dex')).toHaveClass(/is-syncing/);

    await expect(bar).toHaveAttribute('aria-valuenow', '25', { timeout: 10_000 });
    await expect(page.getByText('25% (5 de 20)')).toBeVisible();
    await expect(bar).toHaveAttribute('aria-valuenow', '50', { timeout: 10_000 });
    await expect(page.getByText('50% (10 de 20)')).toBeVisible();

    await expect(page.getByText('Sincronização concluída.')).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('main.dex')).not.toHaveClass(/is-syncing/);
    await expect(page.getByText('20 Pokémon importados.')).toBeVisible();
    await expect(bar).toHaveCount(0);
    expect(forbidden).toEqual([]);
  });

  test('o botão Sincronizar só existe em /sync', async ({ page }) => {
    const forbidden: string[] = [];
    await installSyncApi(page, forbidden, { gets: [idleSync] });

    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Catálogo' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sincronizar' })).toHaveCount(0);

    await page.goto('/pokemon/25');
    await expect(page.locator('#detail-title .name')).toHaveText('pikachu');
    await expect(page.getByRole('button', { name: 'Sincronizar' })).toHaveCount(0);

    await page.goto('/sync');
    await expect(page.getByRole('button', { name: 'Sincronizar' })).toBeVisible();
    await expect(page.getByLabel('Limite')).toBeVisible();
    expect(forbidden).toEqual([]);
  });

  test('na lista, o indicador leva a /sync durante RUNNING e não há link sem sync', async ({
    page,
  }) => {
    const forbidden: string[] = [];
    await installSyncApi(page, forbidden, {
      gets: [idleSync, runningSync('LISTING_SPECIES', 0, 0)],
    });

    await page.goto('/');
    await expect(page.getByRole('link', { name: /bulbasaur/ })).toBeVisible();
    await expect(page.getByRole('link', { name: syncLink })).toHaveCount(0);

    await page.reload();
    const indicator = page.getByRole('link', { name: syncLink });
    await expect(indicator).toBeVisible();
    await indicator.click();
    await expect(page).toHaveURL(/\/sync$/);
    await expect(page.getByRole('heading', { name: 'Sincronização' })).toBeVisible();
    await expect(page.getByText('Sincronização em andamento: Listando espécies.')).toBeVisible();
    const bar = page.getByRole('progressbar', { name: 'Progresso da sincronização' });
    await expect(bar).toBeVisible();
    await expect(bar).not.toHaveAttribute('aria-valuenow');
    expect(forbidden).toEqual([]);
  });

  test('um SUCCESS durante a lista dispara um novo GET /api/pokemon', async ({ page }) => {
    const forbidden: string[] = [];
    await installSyncApi(page, forbidden, {
      gets: [runningSync('FETCHING_POKEMON', 4, 20), successSync],
    });

    let pokemonGets = 0;
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (request.method() === 'GET' && url.pathname === '/api/pokemon') {
        pokemonGets += 1;
      }
    });

    await page.goto('/');
    await expect(page.getByRole('link', { name: /bulbasaur/ })).toBeVisible();
    expect(pokemonGets).toBe(1);

    await expect.poll(() => pokemonGets, { timeout: 10_000 }).toBe(2);
    await expect(page.getByRole('link', { name: /bulbasaur/ })).toBeVisible();
    await expect(page.locator('main.dex')).not.toHaveClass(/is-syncing/);
    expect(forbidden).toEqual([]);
  });

  test('o 409 mostra a mensagem do backend', async ({ page }) => {
    const forbidden: string[] = [];
    await installSyncApi(page, forbidden, {
      gets: [idleSync],
      post: {
        status: 409,
        body: { message: 'Já existe uma sincronização em andamento.' },
      },
    });
    await page.goto('/sync');
    await expect(page.getByText('O catálogo ainda não foi sincronizado.')).toBeVisible();

    await page.getByRole('button', { name: 'Sincronizar' }).click();
    await expect(page.getByRole('alert')).toHaveText('Já existe uma sincronização em andamento.');
    await expect(page.getByText('O catálogo ainda não foi sincronizado.')).toBeVisible();
    expect(forbidden).toEqual([]);
  });
});
