import { Page, Route } from '@playwright/test';
import { installCatalogApi } from './catalog-api';

export interface ScriptedSync {
  state: 'IDLE' | 'RUNNING' | 'SUCCESS' | 'ERROR';
  phase: string | null;
  processed: number | null;
  total: number | null;
  finishedAt: string | null;
  message: string | null;
  importedCount: number | null;
}

export function scriptedSync(
  over: Partial<ScriptedSync> & Pick<ScriptedSync, 'state'>,
): ScriptedSync {
  return {
    phase: null,
    processed: null,
    total: null,
    finishedAt: null,
    message: null,
    importedCount: null,
    ...over,
  };
}

export const idleSync = scriptedSync({ state: 'IDLE' });

export const successSync = scriptedSync({
  state: 'SUCCESS',
  finishedAt: '2026-12-12T21:00:00.000Z',
  importedCount: 20,
});

export function runningSync(phase: string, processed: number, total: number): ScriptedSync {
  return scriptedSync({ state: 'RUNNING', phase, processed, total });
}

async function fulfillJson(route: Route, body: unknown, status = 200): Promise<void> {
  await route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });
}

/**
 * Catalog mocks, plus a scripted `/api/sync`. Registered after the catalog
 * route so this handler wins for the sync URL.
 */
export async function installSyncApi(
  page: Page,
  forbidden: string[],
  script: {
    gets: ScriptedSync[];
    post?: { status: number; body: unknown };
  },
): Promise<void> {
  await installCatalogApi(page, forbidden);
  let getIndex = 0;
  await page.route(
    (url) => url.pathname === '/api/sync',
    async (route) => {
      const request = route.request();
      if (request.method() === 'POST' && script.post) {
        await fulfillJson(route, script.post.body, script.post.status);
        return;
      }
      const body = script.gets[Math.min(getIndex, Math.max(script.gets.length - 1, 0))];
      getIndex += 1;
      await fulfillJson(route, body, request.method() === 'POST' ? 202 : 200);
    },
  );
}
