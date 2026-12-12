import { appConfig } from './app.config';
import { routes } from './app.routes';
import { PokemonDetail } from './pokemon-detail/pokemon-detail';
import { PokemonList } from './pokemon-list/pokemon-list';

describe('appConfig', () => {
  it('registers the shell providers, the catalog route and the detail route', () => {
    expect(routes).toEqual([
      { path: '', component: PokemonList },
      { path: 'pokemon/:nationalNumber', component: PokemonDetail },
    ]);
    expect(appConfig.providers).toHaveLength(3);
  });
});
