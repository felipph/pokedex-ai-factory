import { Routes } from '@angular/router';
import { PokemonDetail } from './features/detail/pokemon-detail';
import { PokemonList } from './features/catalog/pokemon-list';

export const routes: Routes = [
  { path: '', component: PokemonList },
  { path: 'pokemon/:nationalNumber', component: PokemonDetail },
];
