import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, ElementRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CatalogApiService } from '../../core/api/catalog-api.service';
import { type PokemonDetail as PokemonDetailData } from '../../core/api/catalog.models';
import { typeBadgeColors } from '../../shared/type-badge';
import {
  DETAIL_TABS,
  STAT_MAX,
  damageLabel,
  encounterPins,
  formatNationalNumber,
  generationLabel,
  groupEffectiveness,
  hasChart,
  mapKind,
  nextTab,
  orderedMoves,
  regionLabel,
  regionsOf,
  statBarPercent,
  statLabel,
  type DetailTab,
} from './detail-model';

type DetailView = 'loading' | 'error' | 'missing' | 'ready';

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
  private readonly api = inject(CatalogApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly host = inject(ElementRef<HTMLElement>);

  private readonly loading = signal(false);
  private readonly notFound = signal(false);
  private readonly failed = signal(false);
  private requestGeneration = 0;

  protected readonly pokemon = signal<PokemonDetailData | null>(null);
  protected readonly tab = signal<DetailTab>('overview');
  protected readonly moveQuery = signal('');
  protected readonly region = signal<string | null>(null);
  protected readonly selectedPin = signal<string | null>(null);
  protected readonly hoveredPin = signal<string | null>(null);

  protected readonly badgeColors = typeBadgeColors;
  protected readonly detailTabs = DETAIL_TABS;
  protected readonly statMax = STAT_MAX;
  protected readonly formatNumber = formatNationalNumber;
  protected readonly generationText = generationLabel;
  protected readonly statText = statLabel;
  protected readonly barPercent = statBarPercent;
  protected readonly regionText = regionLabel;
  protected readonly categoryText = damageLabel;
  protected readonly mapKind = mapKind;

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

  protected readonly groups = computed(() => groupEffectiveness(this.pokemon()?.effectiveness));
  protected readonly chartReady = computed(() => hasChart(this.pokemon()?.effectiveness));
  protected readonly shownMoves = computed(() =>
    orderedMoves(this.pokemon()?.moves, this.moveQuery()),
  );
  protected readonly regions = computed(() => regionsOf(this.pokemon()?.encounters));
  protected readonly activeRegion = computed(() => {
    const names = this.regions();
    const chosen = this.region();
    if (chosen != null && names.includes(chosen)) {
      return chosen;
    }
    return names[0] ?? null;
  });
  protected readonly pins = computed(() =>
    encounterPins(this.pokemon()?.encounters, this.activeRegion()),
  );
  protected readonly tooltip = computed(() => {
    const key = this.hoveredPin() ?? this.selectedPin();
    return this.pins().find((pin) => pin.key === key) ?? null;
  });
  protected readonly mapLabel = computed(() => {
    const regionName = this.activeRegion();
    const count = this.pins().length;
    const points = count === 1 ? 'ponto' : 'pontos';
    if (regionName == null) {
      return 'Mapa sem encontros';
    }
    return `Mapa de ${regionLabel(regionName)} com ${count} ${points}`;
  });

  constructor() {
    inject(ActivatedRoute)
      .paramMap.pipe(takeUntilDestroyed())
      .subscribe((params) => this.load(params.get('nationalNumber')));
  }

  protected onTabKey(event: KeyboardEvent): void {
    const next = nextTab(this.tab(), event.key);
    if (next == null) {
      return;
    }
    event.preventDefault();
    this.tab.set(next);
    this.focusTab(next);
  }

  protected selectTab(id: DetailTab): void {
    this.tab.set(id);
  }

  protected onMoveQuery(event: Event): void {
    this.moveQuery.set((event.target as HTMLInputElement).value);
  }

  protected selectRegion(name: string): void {
    this.region.set(name);
    this.selectedPin.set(null);
    this.hoveredPin.set(null);
  }

  protected selectPin(key: string): void {
    this.selectedPin.set(this.selectedPin() === key ? null : key);
  }

  protected showPin(key: string): void {
    this.hoveredPin.set(key);
  }

  protected hidePin(): void {
    this.hoveredPin.set(null);
  }

  private focusTab(id: DetailTab): void {
    queueMicrotask(() => {
      const button = (this.host.nativeElement as HTMLElement).querySelector(`#tab-${id}`);
      if (button instanceof HTMLElement) {
        button.focus();
      }
    });
  }

  private load(raw: string | null): void {
    const generation = ++this.requestGeneration;
    const nationalNumber = nationalNumberFrom(raw);
    this.pokemon.set(null);
    this.failed.set(false);
    this.notFound.set(nationalNumber == null);
    this.loading.set(nationalNumber != null);
    this.tab.set('overview');
    this.moveQuery.set('');
    this.region.set(null);
    this.selectedPin.set(null);
    this.hoveredPin.set(null);

    if (nationalNumber == null) {
      return;
    }

    this.api
      .detail(nationalNumber)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (detail) => {
          if (generation !== this.requestGeneration) {
            return;
          }
          this.pokemon.set(detail);
          this.loading.set(false);
        },
        error: (error: HttpErrorResponse) => {
          if (generation !== this.requestGeneration) {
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
