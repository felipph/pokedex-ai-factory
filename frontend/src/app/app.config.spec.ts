import { appConfig } from './app.config';
import { routes } from './app.routes';
import { PokemonDetail } from './features/detail/pokemon-detail';
import { PokemonList } from './features/catalog/pokemon-list';
import { MapsPage } from './features/maps/maps-page';
import { SyncPage } from './features/sync/sync-page';

describe('appConfig', () => {
  it('registers the shell providers and the catalog, detail, maps and sync routes', () => {
    expect(routes).toEqual([
      { path: '', component: PokemonList },
      { path: 'pokemon/:nationalNumber', component: PokemonDetail },
      { path: 'maps', pathMatch: 'full', redirectTo: 'maps/kanto' },
      { path: 'maps/:region', component: MapsPage },
      { path: 'sync', component: SyncPage },
      { path: '**', redirectTo: '' },
    ]);
    expect(appConfig.providers).toHaveLength(3);
  });
});
