import { Routes } from '@angular/router';
import { PokemonDetail } from './features/detail/pokemon-detail';
import { PokemonList } from './features/catalog/pokemon-list';
import { SyncPage } from './features/sync/sync-page';

export const routes: Routes = [
  { path: '', component: PokemonList },
  { path: 'pokemon/:nationalNumber', component: PokemonDetail },
  { path: 'sync', component: SyncPage },
  { path: '**', redirectTo: '' },
];
