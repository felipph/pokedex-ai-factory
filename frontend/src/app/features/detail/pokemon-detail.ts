import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, NavigationEnd, Router } from '@angular/router';
import { combineLatest, filter, take } from 'rxjs';
import { CatalogApiService } from '../../core/api/catalog-api.service';
import { type PokemonDetail as PokemonDetailData } from '../../core/api/catalog.models';
import { DexControls } from '../../core/navigation/dex-controls.service';
import { DexHistory } from '../../core/navigation/dex-history.service';
import { type DexCommand } from '../../core/navigation/dex-input';
import { typeBadgeColors } from '../../shared/type-badge';
import {
  DETAIL_PAGES,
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
  parseDetailPage,
  regionLabel,
  regionsOf,
  statBarPercent,
  statLabel,
  stepPage,
  type DetailPage,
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
  templateUrl: './pokemon-detail.html',
  styleUrl: './pokemon-detail.css',
})
export class PokemonDetail {
  private readonly api = inject(CatalogApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly controls = inject(DexControls);
  private readonly history = inject(DexHistory);

  private readonly loading = signal(false);
  private readonly notFound = signal(false);
  private readonly failed = signal(false);
  private requestGeneration = 0;
  private pokemonKey: string | null = null;
  private pageSeen = false;

  /** Alterna o nome da animação para ela recomeçar a cada página, sem recriar o painel. */
  protected readonly swapName = signal('dex-page-swap');

  protected readonly pokemon = signal<PokemonDetailData | null>(null);
  protected readonly page = signal<DetailPage>('overview');
  protected readonly moveQuery = signal('');
  protected readonly region = signal<string | null>(null);
  protected readonly selectedPin = signal<string | null>(null);
  protected readonly hoveredPin = signal<string | null>(null);

  protected readonly badgeColors = typeBadgeColors;
  protected readonly detailPages = DETAIL_PAGES;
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
    effect(() => {
      this.page();
      if (!this.pageSeen) {
        this.pageSeen = true;
        return;
      }
      untracked(() => {
        this.swapName.update((name) =>
          name === 'dex-page-swap' ? 'dex-page-swap-alt' : 'dex-page-swap',
        );
      });
    });
    this.controls.bind((command) => this.onCommand(command), this.destroyRef);

    combineLatest([this.route.paramMap, this.route.queryParamMap])
      .pipe(takeUntilDestroyed())
      .subscribe(([params, query]) => {
        const raw = params.get('nationalNumber');
        const switched = this.pokemonKey != null && this.pokemonKey !== raw;
        if (this.pokemonKey !== raw) {
          this.pokemonKey = raw;
          this.load(raw);
        }
        if (switched) {
          this.page.set('overview');
          if (query.get('page') != null) {
            this.clearPageQuery(raw);
          }
          return;
        }
        this.page.set(parseDetailPage(query.get('page')));
      });
  }

  protected onTabKey(event: KeyboardEvent): void {
    const next = nextTab(this.page(), event.key);
    if (next == null) {
      return;
    }
    event.preventDefault();
    this.selectPage(next);
    this.focusTab(next);
  }

  protected selectPage(id: DetailPage): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { page: id === 'overview' ? null : id },
      replaceUrl: true,
    });
  }

  protected onBack(event: MouseEvent): void {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
      return;
    }
    event.preventDefault();
    this.history.back();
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

  private onCommand(command: DexCommand): boolean {
    if (command !== 'left' && command !== 'right') {
      return false;
    }
    if (this.view() !== 'ready') {
      return false;
    }
    const next = stepPage(this.page(), command);
    if (next == null) {
      return false;
    }
    const moveFocus = this.focusInsideTablist();
    this.selectPage(next);
    if (moveFocus) {
      this.focusTab(next);
    }
    return true;
  }

  private focusInsideTablist(): boolean {
    const active = document.activeElement;
    const tablist = this.host.nativeElement.querySelector('[role="tablist"]');
    return active instanceof Node && tablist instanceof HTMLElement && tablist.contains(active);
  }

  private focusTab(id: DetailPage): void {
    queueMicrotask(() => {
      const button = (this.host.nativeElement as HTMLElement).querySelector(`#tab-${id}`);
      if (button instanceof HTMLElement) {
        button.focus();
      }
    });
  }

  /** Tira `?page=` depois que a troca de Pokémon termina, para o reload abrir em Dados. */
  private clearPageQuery(nationalNumber: string | null): void {
    const clear = (): void => {
      if (this.pokemonKey !== nationalNumber) {
        return;
      }
      if (this.route.snapshot.queryParamMap.get('page') == null) {
        return;
      }
      void this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { page: null },
        replaceUrl: true,
      });
    };

    if (this.router.currentNavigation() == null) {
      clear();
      return;
    }

    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        take(1),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => clear());
  }

  private load(raw: string | null): void {
    const generation = ++this.requestGeneration;
    const nationalNumber = nationalNumberFrom(raw);
    this.pokemon.set(null);
    this.failed.set(false);
    this.notFound.set(nationalNumber == null);
    this.loading.set(nationalNumber != null);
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
