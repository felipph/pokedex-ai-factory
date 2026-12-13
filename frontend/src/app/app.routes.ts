import { Routes } from '@angular/router';
import { PokemonDetail } from './features/detail/pokemon-detail';
import { PokemonList } from './features/catalog/pokemon-list';
import { MapsPage } from './features/maps/maps-page';
import { SyncPage } from './features/sync/sync-page';

export const routes: Routes = [
  { path: '', component: PokemonList },
  { path: 'pokemon/:nationalNumber', component: PokemonDetail },
  { path: 'maps', pathMatch: 'full', redirectTo: 'maps/kanto' },
  { path: 'maps/:region', component: MapsPage },
  { path: 'sync', component: SyncPage },
  { path: '**', redirectTo: '' },
];
