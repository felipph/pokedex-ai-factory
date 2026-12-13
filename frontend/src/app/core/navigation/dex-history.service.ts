import { Location } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, NavigationStart, Router } from '@angular/router';

type NavigationTrigger = NonNullable<NavigationStart['navigationTrigger']>;

/**
 * Profundidade de navegação dentro do app.
 *
 * No Angular 22, `Router.lastSuccessfulNavigation` e `Router.currentNavigation` são signals.
 * `extras.replaceUrl` sai de lá. `restoredState` não faz parte de `Navigation`; ele chega em
 * `NavigationStart` (o id gravado no histórico pelo próprio Router).
 */
@Injectable({ providedIn: 'root' })
export class DexHistory {
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly depthByNavigationId = new Map<number, number>();
  private depth = 0;
  private started = false;
  private pending: { id: number; trigger: NavigationTrigger; restoredId: number | null } | null =
    null;

  constructor() {
    this.router.events.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (event instanceof NavigationStart) {
        this.pending = {
          id: event.id,
          trigger: event.navigationTrigger ?? 'imperative',
          restoredId: event.restoredState?.navigationId ?? null,
        };
        return;
      }
      if (event instanceof NavigationEnd) {
        this.remember(event.id);
      }
    });

    const completed = this.router.currentNavigation() ?? this.router.lastSuccessfulNavigation();
    if (completed) {
      this.remember(completed.id);
    }
  }

  canGoBack(): boolean {
    return this.depth > 0;
  }

  back(): void {
    if (this.canGoBack()) {
      this.location.back();
      return;
    }
    // Na lista, B sem histórico anterior não faz nada: a URL (e os filtros) fica.
    if (this.isList()) {
      return;
    }
    void this.router.navigateByUrl('/');
  }

  private isList(): boolean {
    const path = this.router.url.split(/[?#]/)[0];
    return path === '' || path === '/';
  }

  private remember(id: number): void {
    if (this.depthByNavigationId.has(id)) {
      return;
    }

    const nav = this.router.currentNavigation() ?? this.router.lastSuccessfulNavigation();
    const pending = this.pending?.id === id ? this.pending : null;
    const trigger = pending?.trigger ?? nav?.trigger ?? 'imperative';
    const restoredId = pending?.restoredId ?? null;
    const replaceUrl = nav?.id === id && nav.extras.replaceUrl === true;

    if (trigger === 'popstate') {
      this.depth = restoredId == null ? 0 : (this.depthByNavigationId.get(restoredId) ?? 0);
    } else if (!this.started && replaceUrl) {
      // A navegação inicial do Router usa replaceUrl; a página de entrada fica em 0.
      this.depth = 0;
    } else if (replaceUrl && this.started) {
      // A entrada atual foi substituída; a profundidade continua a mesma.
    } else {
      this.depth += 1;
    }
    this.started = true;

    this.depthByNavigationId.set(id, this.depth);
  }
}
