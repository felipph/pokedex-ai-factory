import { Component, DestroyRef, ElementRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { EMPTY, Observable, catchError, map, merge, of, switchMap } from 'rxjs';
import { CatalogApiService } from '../../core/api/catalog-api.service';
import { RegionLocation, RegionPokemon } from '../../core/api/catalog.models';
import { DexControls } from '../../core/navigation/dex-controls.service';
import { DexCommand } from '../../core/navigation/dex-input';
import { SyncCatalogRefresh } from '../../core/sync/sync-catalog-refresh';
import { readablePlace, regionLabel } from '../../shared/places';
import { RegionMap } from '../../shared/region-map/region-map';
import { REGION_IDS, RegionId, isRegionId } from '../../shared/region-maps';

type MapsView = 'loading' | 'error' | 'empty' | 'ready';

interface RegionLoad {
  ok: boolean;
  reason: LoadReason;
  locations: RegionLocation[];
}

type LoadReason = 'route' | 'refresh';

interface RegionPokemonEntry extends RegionPokemon {
  index: number;
  locationArea: string;
}

interface RegionLocationGroup {
  locationArea: string;
  label: string;
  pokemon: RegionPokemonEntry[];
}

@Component({
  selector: 'app-maps-page',
  imports: [RouterLink, RegionMap],
  templateUrl: './maps-page.html',
  styleUrl: './maps-page.css',
})
export class MapsPage {
  private readonly api = inject(CatalogApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly controls = inject(DexControls);
  private readonly syncRefresh = inject(SyncCatalogRefresh);
  private readonly host = inject(ElementRef<HTMLElement>);

  private readonly locations = signal<RegionLocation[]>([]);
  private readonly loading = signal(true);
  private readonly loadError = signal(false);

  protected readonly regionIds = REGION_IDS;
  protected readonly regionName = regionLabel;
  protected readonly region = signal<RegionId | null>(null);
  protected readonly selected = signal(0);
  /** Falha de recarga: a lista que já está na tela permanece. */
  protected readonly refreshFailed = signal(false);

  protected readonly entries = computed(() => flattenLocations(this.locations()));
  protected readonly groups = computed(() => groupEntries(this.entries()));
  protected readonly view = computed<MapsView>(() => {
    if (this.loadError()) {
      return 'error';
    }
    if (this.loading()) {
      return 'loading';
    }
    if (this.entries().length === 0) {
      return 'empty';
    }
    return 'ready';
  });

  constructor() {
    merge(
      this.route.paramMap.pipe(
        map((params) => ({ raw: params.get('region'), reason: 'route' as const })),
      ),
      this.syncRefresh.refreshed$.pipe(
        map(() => ({
          raw: this.route.snapshot.paramMap.get('region'),
          reason: 'refresh' as const,
        })),
      ),
    )
      .pipe(
        switchMap((request) => this.fetch(request.raw, request.reason)),
        takeUntilDestroyed(),
      )
      .subscribe((result) => {
        if (result.reason === 'refresh' && !result.ok && !this.loading()) {
          this.refreshFailed.set(true);
          return;
        }
        // A seleção vigente é a do momento da resposta: ela pode ter mudado durante o request.
        const current = result.reason === 'refresh' ? this.entries()[this.selected()] : undefined;
        this.loading.set(false);
        this.refreshFailed.set(false);
        this.loadError.set(!result.ok);
        this.locations.set(result.ok ? result.locations : []);
        this.selected.set(current == null ? 0 : preservedIndex(result.locations, current));
      });

    this.controls.bind((command) => this.handle(command), this.destroyRef);
  }

  protected formatNumber(value: number): string {
    return `#${String(value).padStart(3, '0')}`;
  }

  private fetch(raw: string | null, reason: LoadReason): Observable<RegionLoad> {
    const id = canonicalRegion(raw);
    if (id == null) {
      void this.router.navigate(['/maps', 'kanto'], { replaceUrl: true });
      return EMPTY;
    }
    if (raw !== id) {
      void this.router.navigate(['/maps', id], { replaceUrl: true });
      return EMPTY;
    }

    const keep =
      reason === 'refresh' && this.region() === id && !this.loading() && !this.loadError();
    this.region.set(id);
    if (!keep) {
      this.loading.set(true);
      this.loadError.set(false);
      this.refreshFailed.set(false);
      this.locations.set([]);
      this.selected.set(0);
    }
    return this.api.regionLocations(id).pipe(
      map((body) => ({
        ok: true,
        reason,
        locations: body.locations,
      })),
      catchError(() => of({ ok: false, reason, locations: [] as RegionLocation[] })),
    );
  }

  private handle(command: DexCommand): boolean {
    switch (command) {
      case 'up':
        return this.move(-1);
      case 'down':
        return this.move(1);
      case 'left':
        return this.stepRegion(-1);
      case 'right':
        return this.stepRegion(1);
      case 'a':
        return this.openSelected();
      case 'b':
        return false;
    }
  }

  private move(delta: number): boolean {
    const links = this.host.nativeElement.querySelectorAll('a.pokemon-link');
    if (links.length === 0) {
      return false;
    }
    const next = Math.min(Math.max(this.selected() + delta, 0), links.length - 1);
    this.selected.set(next);
    const link = links[next];
    if (link instanceof HTMLElement) {
      link.focus();
    }
    return true;
  }

  private stepRegion(delta: number): boolean {
    const current = this.region();
    if (current == null) {
      return false;
    }
    const index = REGION_IDS.indexOf(current);
    const next = index + delta;
    if (next < 0 || next >= REGION_IDS.length) {
      return true;
    }
    void this.router.navigate(['/maps', REGION_IDS[next]]);
    return true;
  }

  private openSelected(): boolean {
    const entry = this.entries()[this.selected()];
    if (entry == null) {
      return false;
    }
    void this.router.navigate(['/pokemon', entry.nationalNumber]);
    return true;
  }
}

function canonicalRegion(raw: string | null): RegionId | null {
  const id = (raw ?? '').trim().toLowerCase();
  return isRegionId(id) ? id : null;
}

function preservedIndex(
  locations: readonly RegionLocation[],
  previous: RegionPokemonEntry,
): number {
  const entries = flattenLocations(locations);
  if (entries.length === 0) {
    return 0;
  }
  const sameSpot = entries[previous.index];
  if (
    sameSpot != null &&
    sameSpot.nationalNumber === previous.nationalNumber &&
    sameSpot.locationArea === previous.locationArea
  ) {
    return previous.index;
  }
  const found = entries.findIndex(
    (entry) =>
      entry.nationalNumber === previous.nationalNumber &&
      entry.locationArea === previous.locationArea,
  );
  if (found >= 0) {
    return found;
  }
  return Math.min(previous.index, entries.length - 1);
}

function flattenLocations(locations: readonly RegionLocation[]): RegionPokemonEntry[] {
  const entries: RegionPokemonEntry[] = [];
  for (const location of locations) {
    for (const pokemon of location.pokemon) {
      entries.push({ ...pokemon, index: entries.length, locationArea: location.locationArea });
    }
  }
  return entries;
}

function groupEntries(entries: readonly RegionPokemonEntry[]): RegionLocationGroup[] {
  const groups: RegionLocationGroup[] = [];
  for (const entry of entries) {
    const last = groups.at(-1);
    if (last != null && last.locationArea === entry.locationArea) {
      last.pokemon.push(entry);
      continue;
    }
    groups.push({
      locationArea: entry.locationArea,
      label: readablePlace(entry.locationArea),
      pokemon: [entry],
    });
  }
  return groups;
}
