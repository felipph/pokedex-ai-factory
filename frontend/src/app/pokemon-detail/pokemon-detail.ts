import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  PokemonApiService,
  type PokemonDetail as PokemonDetailData,
} from '../core/pokemon-api.service';
import { typeBadgeColors } from '../core/type-badge';

type DetailView = 'loading' | 'error' | 'missing' | 'ready';

const STAT_LABELS: Record<string, string> = {
  hp: 'PS',
  attack: 'Ataque',
  defense: 'Defesa',
  'special-attack': 'Ataque Especial',
  'special-defense': 'Defesa Especial',
  speed: 'Velocidade',
};

function nationalNumberFrom(raw: string | null): number | null {
  if (raw == null || !/^[1-9]\d*$/.test(raw)) {
    return null;
  }
  const value = Number(raw);
  return Number.isSafeInteger(value) ? value : null;
}

@Component({
  selector: 'app-pokemon-detail',
  imports: [RouterLink],
  templateUrl: './pokemon-detail.html',
  styleUrl: './pokemon-detail.css',
})
export class PokemonDetail {
  private readonly api = inject(PokemonApiService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly loading = signal(false);
  private readonly notFound = signal(false);
  private readonly failed = signal(false);
  private generation = 0;

  protected readonly pokemon = signal<PokemonDetailData | null>(null);
  protected readonly badgeColors = typeBadgeColors;

  protected readonly view = computed<DetailView>(() => {
    if (this.notFound()) {
      return 'missing';
    }
    if (this.failed()) {
      return 'error';
    }
    if (this.loading() || this.pokemon() == null) {
      return 'loading';
    }
    return 'ready';
  });

  constructor() {
    inject(ActivatedRoute)
      .paramMap.pipe(takeUntilDestroyed())
      .subscribe((params) => this.load(params.get('nationalNumber')));
  }

  protected statLabel(name: string): string {
    return STAT_LABELS[name] ?? name;
  }

  private load(raw: string | null): void {
    const generation = ++this.generation;
    const nationalNumber = nationalNumberFrom(raw);
    this.pokemon.set(null);
    this.failed.set(false);
    this.notFound.set(nationalNumber == null);
    this.loading.set(nationalNumber != null);

    if (nationalNumber == null) {
      return;
    }

    this.api
      .detail(nationalNumber)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (detail) => {
          if (generation !== this.generation) {
            return;
          }
          this.pokemon.set(detail);
          this.loading.set(false);
        },
        error: (error: HttpErrorResponse) => {
          if (generation !== this.generation) {
            return;
          }
          this.loading.set(false);
          if (error.status === 404) {
            this.notFound.set(true);
            return;
          }
          this.failed.set(true);
        },
      });
  }
}
