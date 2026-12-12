import { appConfig } from './app.config';
import { routes } from './app.routes';

describe('appConfig', () => {
  it('registers the shell providers and leaves routes for later screens', () => {
    expect(routes).toEqual([]);
    expect(appConfig.providers).toHaveLength(3);
  });
});
