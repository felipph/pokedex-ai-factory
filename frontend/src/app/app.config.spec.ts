import { appConfig } from './app.config';
import { routes } from './app.routes';
import { PokemonList } from './pokemon-list/pokemon-list';

describe('appConfig', () => {
  it('registers the shell providers and the catalog route', () => {
    expect(routes).toEqual([{ path: '', component: PokemonList }]);
    expect(appConfig.providers).toHaveLength(3);
  });
});
