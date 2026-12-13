import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter } from 'rxjs';

type DexSection = 'pokedex' | 'maps' | 'sync';

@Component({
  selector: 'app-main-menu',
  imports: [RouterLink],
  templateUrl: './main-menu.html',
  styleUrl: './main-menu.css',
})
export class MainMenu {
  private readonly router = inject(Router);
  private readonly url = signal(this.router.url);

  protected readonly current = computed(() => sectionFor(this.url()));

  constructor() {
    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe((event) => this.url.set(event.urlAfterRedirects));
  }
}

function sectionFor(url: string): DexSection | null {
  const path = url.split(/[?#]/)[0] || '/';
  if (path === '/sync' || path.startsWith('/sync/')) {
    return 'sync';
  }
  if (path === '/maps' || path.startsWith('/maps/')) {
    return 'maps';
  }
  if (path === '/' || path === '/pokemon' || path.startsWith('/pokemon/')) {
    return 'pokedex';
  }
  return null;
}
