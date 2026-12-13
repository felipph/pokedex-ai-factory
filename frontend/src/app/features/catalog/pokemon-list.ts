import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { CatalogApiService } from '../../core/api/catalog-api.service';
import { PokemonPage } from '../../core/api/catalog.models';
import { catalogGenerations, GenerationSelection } from '../../core/generation/generation';
import { SyncCatalogRefresh } from '../../core/sync/sync-catalog-refresh';
import { typeBadgeColors } from '../../shared/type-badge';

type CatalogView = 'loading' | 'error' | 'unsynced' | 'empty' | 'list';

@Component({
  selector: 'app-pokemon-list',
  imports: [RouterLink],
  templateUrl: './pokemon-list.html',
  styleUrl: './pokemon-list.css',
})
export class PokemonList {
  private readonly api = inject(CatalogApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly syncRefresh = inject(SyncCatalogRefresh);
  private readonly generations = inject(GenerationSelection);

  private readonly loading = signal(true);
  private readonly listError = signal(false);
  private readonly typesLoaded = signal(false);
  private readonly typesFailed = signal(false);
  private readonly pageData = signal<PokemonPage | null>(null);
  private readonly query = signal('');
  private listGeneration = 0;

  protected readonly types = signal<string[]>([]);
  protected readonly draftQuery = signal('');
  protected readonly type = signal('');
  protected readonly pageIndex = signal(0);
  protected readonly badgeColors = typeBadgeColors;

  protected readonly items = computed(() => this.pageData()?.items ?? []);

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
    this.loadTypes();
    this.loadPage();
    this.generations.changed$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.pageIndex.set(0);
      this.loadPage();
    });
    this.syncRefresh.refreshed$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.pageIndex.set(0);
      this.loadTypes();
      this.loadPage();
    });
  }

  protected onDraft(event: Event): void {
    this.draftQuery.set(this.controlValue(event));
  }

  protected onSearch(event: Event): void {
    event.preventDefault();
    this.query.set(this.draftQuery());
    this.pageIndex.set(0);
    this.loadPage();
  }

  protected onType(event: Event): void {
    this.type.set(this.controlValue(event));
    this.pageIndex.set(0);
    this.loadPage();
  }

  protected previous(): void {
    if (this.pageIndex() === 0) {
      return;
    }
    this.pageIndex.update((page) => page - 1);
    this.loadPage();
  }

  protected next(): void {
    if (!this.hasNext()) {
      return;
    }
    this.pageIndex.update((page) => page + 1);
    this.loadPage();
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
    const requestId = ++this.listGeneration;
    this.loading.set(true);
    this.listError.set(false);

    this.api
      .list(
        this.pageIndex(),
        this.query(),
        this.type(),
        catalogGenerations(this.generations.current()),
      )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (page) => {
          if (requestId !== this.listGeneration) {
            return;
          }
          this.pageData.set(page);
          this.loading.set(false);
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

  private controlValue(event: Event): string {
    return (event.target as HTMLInputElement | HTMLSelectElement).value;
  }
}
