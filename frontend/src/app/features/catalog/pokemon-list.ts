import { Location } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, ParamMap, Router } from '@angular/router';
import { CatalogApiService } from '../../core/api/catalog-api.service';
import { PokemonPage } from '../../core/api/catalog.models';
import { catalogGenerations, GenerationSelection } from '../../core/generation/generation';
import { DexControls } from '../../core/navigation/dex-controls.service';
import { DexCommand } from '../../core/navigation/dex-input';
import { SyncCatalogRefresh } from '../../core/sync/sync-catalog-refresh';
import { typeBadgeColors } from '../../shared/type-badge';
import { ListQuery, moveSelection, parseListQuery, toQueryParams } from './list-query';

type CatalogView = 'loading' | 'error' | 'unsynced' | 'empty' | 'list';
type RevealMode = 'scroll' | 'focus';

@Component({
  selector: 'app-pokemon-list',
  templateUrl: './pokemon-list.html',
  styleUrl: './pokemon-list.css',
})
export class PokemonList {
  private readonly api = inject(CatalogApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly syncRefresh = inject(SyncCatalogRefresh);
  private readonly generations = inject(GenerationSelection);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly controls = inject(DexControls);
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly injector = inject(Injector);

  private readonly loading = signal(true);
  private readonly listError = signal(false);
  private readonly typesLoaded = signal(false);
  private readonly typesFailed = signal(false);
  private readonly pageData = signal<PokemonPage | null>(null);
  private readonly query = signal<ListQuery>({
    q: '',
    type: '',
    gen: 'all',
    page: 0,
    sel: null,
  });

  private listGeneration = 0;
  private loadedKey: string | null = null;
  private routeSeen = false;
  private applyingUrlGen = false;
  private forceReload = false;
  private pendingEdge: { key: string; edge: 'first' | 'last' } | null = null;
  private revealMode: RevealMode | null = null;

  protected readonly types = signal<string[]>([]);
  protected readonly draftQuery = signal('');
  protected readonly badgeColors = typeBadgeColors;

  protected readonly type = computed(() => this.query().type);
  protected readonly pageIndex = computed(() => this.query().page);
  protected readonly items = computed(() => this.pageData()?.items ?? []);
  protected readonly totalPages = computed(() => this.pageData()?.totalPages ?? 0);
  protected readonly selectedItem = computed(() => {
    const sel = this.query().sel;
    if (sel == null) {
      return null;
    }
    return this.items().find((item) => item.nationalNumber === sel) ?? null;
  });

  protected readonly view = computed<CatalogView>(() => {
    if (this.listError()) {
      return 'error';
    }
    if (this.loading() || !this.typesLoaded()) {
      return 'loading';
    }
    if (this.items().length > 0) {
      return 'list';
    }
    if (!this.typesFailed() && this.types().length === 0) {
      return 'unsynced';
    }
    return 'empty';
  });

  protected readonly showPager = computed(() => {
    const current = this.view();
    return current === 'list' || current === 'unsynced' || current === 'empty';
  });

  protected readonly hasNext = computed(() => {
    const page = this.pageData();
    return page != null && this.pageIndex() + 1 < page.totalPages;
  });

  constructor() {
    this.controls.bind((command) => this.onCommand(command), this.destroyRef);

    this.generations.changed$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((gen) => {
      if (this.applyingUrlGen) {
        return;
      }
      this.navigate({ ...this.query(), gen, page: 0, sel: null });
    });

    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      this.applyRoute(params);
    });

    this.syncRefresh.refreshed$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.onCatalogRefresh();
    });

    this.loadTypes();
  }

  protected isSelected(nationalNumber: number): boolean {
    return this.query().sel === nationalNumber;
  }

  protected entryNo(nationalNumber: number): string {
    return String(nationalNumber).padStart(3, '0');
  }

  protected itemUrl(nationalNumber: number): string {
    return this.router.serializeUrl(this.router.createUrlTree(['/pokemon', nationalNumber]));
  }

  protected openItem(nationalNumber: number, event: MouseEvent): void {
    if (
      event.button !== 0 ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.metaKey ||
      event.defaultPrevented
    ) {
      return;
    }
    event.preventDefault();
    this.rememberSelection(nationalNumber);
    void this.router.navigate(['/pokemon', nationalNumber]);
  }

  protected onDraft(event: Event): void {
    this.draftQuery.set(this.controlValue(event));
  }

  protected onSearch(event: Event): void {
    event.preventDefault();
    this.navigate({ ...this.query(), q: this.draftQuery().trim(), page: 0, sel: null });
  }

  protected onType(event: Event): void {
    this.navigate({
      ...this.query(),
      type: this.controlValue(event).trim().toLowerCase(),
      page: 0,
      sel: null,
    });
  }

  protected previous(): void {
    if (this.query().page === 0) {
      return;
    }
    this.navigate({ ...this.query(), page: this.query().page - 1, sel: null });
  }

  protected next(): void {
    if (!this.hasNext()) {
      return;
    }
    this.navigate({ ...this.query(), page: this.query().page + 1, sel: null });
  }

  private applyRoute(params: ParamMap): void {
    const parsed = parseListQuery(params);
    // gen ausente não é "Todas": a seleção atual vale e entra na URL.
    // 'all' continua omitido, então ausência e Todas coincidem.
    if (!params.has('gen')) {
      const current = this.generations.current();
      if (current !== 'all') {
        this.navigate({ ...parsed, gen: current });
        return;
      }
    }

    const next = parsed;
    const previous = this.query();
    if (!this.routeSeen || previous.q !== next.q) {
      this.draftQuery.set(next.q);
    }
    this.routeSeen = true;
    this.query.set(next);

    if (params.has('gen') && next.gen !== this.generations.current()) {
      this.applyingUrlGen = true;
      this.generations.select(next.gen);
      this.applyingUrlGen = false;
    }

    const key = filterKey(next);
    if (this.forceReload || key !== this.loadedKey) {
      this.forceReload = false;
      this.loadedKey = key;
      this.revealMode = null;
      this.loadPage();
      return;
    }
    this.revealSelection();
  }

  private onCatalogRefresh(): void {
    this.loadTypes();
    const current = this.query();
    this.forceReload = true;
    if (current.page !== 0 || current.sel != null) {
      this.navigate({ ...current, page: 0, sel: null });
      return;
    }
    this.forceReload = false;
    this.loadedKey = filterKey(current);
    this.loadPage();
  }

  private onCommand(command: DexCommand): boolean {
    if (command === 'b') {
      return false;
    }
    if (command === 'a') {
      const sel = this.query().sel;
      if (sel == null || !this.items().some((item) => item.nationalNumber === sel)) {
        return false;
      }
      this.rememberSelection(sel);
      void this.router.navigate(['/pokemon', sel]);
      return true;
    }
    if (this.view() !== 'list') {
      return true;
    }

    const items = this.items();
    const index = items.findIndex((item) => item.nationalNumber === this.query().sel);
    const move = moveSelection(
      index,
      command,
      this.columnCount(),
      items.length,
      this.query().page > 0,
      this.hasNext(),
    );
    if (move == null) {
      return true;
    }
    if ('page' in move) {
      this.turnPage(move.page);
      return true;
    }
    const item = items[move.index];
    if (item == null) {
      return true;
    }
    this.revealMode = 'focus';
    this.navigate({ ...this.query(), sel: item.nationalNumber });
    return true;
  }

  private turnPage(direction: 'prev' | 'next'): void {
    const page = direction === 'next' ? this.query().page + 1 : this.query().page - 1;
    const next = { ...this.query(), page, sel: null };
    this.pendingEdge = { key: filterKey(next), edge: direction === 'next' ? 'first' : 'last' };
    this.navigate(next);
  }

  private rememberSelection(nationalNumber: number): void {
    const tree = this.router.createUrlTree([], {
      queryParams: toQueryParams({ ...this.query(), sel: nationalNumber }),
    });
    const url = this.router.serializeUrl(tree);
    const queryIndex = url.indexOf('?');
    if (queryIndex === -1) {
      this.location.replaceState(url);
      return;
    }
    this.location.replaceState(url.slice(0, queryIndex), url.slice(queryIndex + 1));
  }

  private navigate(next: ListQuery): void {
    void this.router.navigate([], {
      queryParams: toQueryParams(next),
      replaceUrl: true,
    });
  }

  private loadTypes(): void {
    this.api
      .types()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (types) => {
          this.types.set(types);
          this.typesLoaded.set(true);
        },
        error: () => {
          this.typesFailed.set(true);
          this.typesLoaded.set(true);
        },
      });
  }

  private loadPage(): void {
    const key = filterKey(this.query());
    const edge = this.pendingEdge?.key === key ? this.pendingEdge.edge : null;
    this.pendingEdge = null;
    const requestId = ++this.listGeneration;
    this.loading.set(true);
    this.listError.set(false);

    this.api
      .list(
        this.query().page,
        this.query().q,
        this.query().type,
        catalogGenerations(this.query().gen),
      )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (page) => {
          if (requestId !== this.listGeneration) {
            return;
          }
          this.pageData.set(page);
          this.loading.set(false);
          this.afterLoad(edge, page);
        },
        error: () => {
          if (requestId !== this.listGeneration) {
            return;
          }
          this.pageData.set(null);
          this.listError.set(true);
          this.loading.set(false);
        },
      });
  }

  private afterLoad(edge: 'first' | 'last' | null, page: PokemonPage): void {
    if (edge != null && page.items.length > 0) {
      const item = edge === 'first' ? page.items[0] : page.items[page.items.length - 1];
      this.revealMode = 'scroll';
      this.navigate({ ...this.query(), sel: item.nationalNumber });
      return;
    }
    if (page.items.some((item) => item.nationalNumber === this.query().sel)) {
      this.revealMode = 'scroll';
      this.revealSelection();
    }
  }

  private revealSelection(): void {
    const mode = this.revealMode;
    this.revealMode = null;
    const sel = this.query().sel;
    if (mode == null || sel == null) {
      return;
    }
    afterNextRender(
      () => {
        const link = this.linkFor(sel);
        if (link == null) {
          return;
        }
        if (mode === 'scroll') {
          link.scrollIntoView({ block: 'center' });
          link.focus({ preventScroll: true });
          return;
        }
        link.focus();
      },
      { injector: this.injector },
    );
  }

  private linkFor(nationalNumber: number): HTMLAnchorElement | null {
    const links = [
      ...this.host.nativeElement.querySelectorAll('ul.dex-list a'),
    ] as HTMLAnchorElement[];
    return links.find((link) => link.getAttribute('href') === `/pokemon/${nationalNumber}`) ?? null;
  }

  private columnCount(): number {
    const rows = [...this.host.nativeElement.querySelectorAll('ul.dex-list > li')] as HTMLElement[];
    if (rows.length === 0) {
      return 1;
    }
    const top = rows[0].offsetTop;
    let count = 0;
    for (const row of rows) {
      if (row.offsetTop !== top) {
        break;
      }
      count += 1;
    }
    return count;
  }

  private controlValue(event: Event): string {
    return (event.target as HTMLInputElement | HTMLSelectElement).value;
  }
}

function filterKey(query: ListQuery): string {
  return `${query.q}\0${query.type}\0${query.gen}\0${query.page}`;
}
