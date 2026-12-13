import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { pokemonPage } from '../testing/catalog-fixtures';
import { syncStatus } from '../testing/sync-fixtures';
import { App } from './app';
import { routes } from './app.routes';
import { GenerationSelection } from './core/generation/generation';
import { SYNC_STATUS_POLL } from './core/sync/sync-status-poll';

const idleStatus = syncStatus();
const runningStatus = syncStatus({ state: 'RUNNING' });

function flushInitialRequests(
  http: HttpTestingController,
  sync: typeof idleStatus = idleStatus,
): void {
  for (const req of http.match((request) => request.url.startsWith('/api/'))) {
    if (req.request.url === '/api/sync') {
      req.flush(sync);
    } else if (req.request.url === '/api/pokemon/types') {
      req.flush(['grass']);
    } else {
      req.flush(pokemonPage());
    }
  }
}

describe('App', () => {
  let http: HttpTestingController;
  let poll: Subject<number>;

  beforeEach(async () => {
    poll = new Subject<number>();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: SYNC_STATUS_POLL, useValue: poll },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('should create the app', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    flushInitialRequests(http);
    await fixture.whenStable();
    flushInitialRequests(http);
    expect(fixture.componentInstance).toBeTruthy();
    fixture.destroy();
  });

  it('renders the Pokédex shell without the sync form', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    flushInitialRequests(http);
    await fixture.whenStable();
    flushInitialRequests(http);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    const title = compiled.querySelector('h1');
    const outlet = compiled.querySelector('router-outlet');

    expect(title?.textContent).toContain('Pokédex');
    expect(outlet).not.toBeNull();
    expect(compiled.querySelector('app-sync-page')).toBeNull();
    expect(compiled.querySelector('#sync-limit')).toBeNull();
    expect(compiled.querySelector('a.sync-indicator')).toBeNull();
    expect(compiled.textContent).not.toContain('Sincronizar');
    const dex = compiled.querySelector('main.dex');
    expect(dex?.getAttribute('data-gen')).toBeNull();
    expect(dex?.getAttribute('data-style')).toBe('bw');
    expect(dex?.classList.contains('is-syncing')).toBe(false);
    expect(compiled.querySelector('.led-lens')).not.toBeNull();
    expect(compiled.querySelector('.led-red')).not.toBeNull();
    expect(compiled.querySelector('.led-yellow')).not.toBeNull();
    expect(compiled.querySelector('.led-green')).not.toBeNull();
    expect(compiled.querySelector('.dex-bezel')).not.toBeNull();
    expect(compiled.querySelector('.dpad')).not.toBeNull();
    const controls = compiled.querySelector('.dex-controls');
    expect(controls?.hasAttribute('aria-hidden')).toBe(false);
    expect(controls?.getAttribute('role')).toBe('group');
    expect(controls?.getAttribute('aria-label')).toBe('Controles');
    expect(controls?.querySelectorAll('button')).toHaveLength(6);
    const menu = compiled.querySelector('nav');
    expect(menu?.textContent).toContain('Pokédex');
    expect(menu?.textContent).toContain('Mapas');
    expect(menu?.textContent).toContain('Sync');
    expect(compiled.querySelector('.dex-lights')?.getAttribute('aria-hidden')).toBe('true');
    fixture.destroy();
  });

  it('applies data-gen and pulses the indicator class while sync is running', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await TestBed.inject(Router).navigateByUrl('/');
    await fixture.whenStable();
    fixture.detectChanges();
    flushInitialRequests(http, runningStatus);
    await fixture.whenStable();
    flushInitialRequests(http, runningStatus);

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('app-pokemon-list')).not.toBeNull();
    expect(compiled.querySelector('#sync-limit')).toBeNull();
    expect(compiled.querySelector('main.dex')?.classList.contains('is-syncing')).toBe(true);
    const link = compiled.querySelector('a.sync-indicator');
    expect(link?.getAttribute('href')).toBe('/sync');
    expect(link?.getAttribute('aria-label')).toBe('Sincronização em andamento. Abrir Sync.');

    const gen1 = compiled.querySelector('#generation-1') as HTMLInputElement;
    gen1.checked = true;
    gen1.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    await fixture.whenStable();

    const pending = http.match((request) => request.url === '/api/pokemon');
    expect(pending.some((request) => request.request.params.get('generation') === '1')).toBe(true);
    for (const request of pending) {
      request.flush(pokemonPage());
    }
    await fixture.whenStable();
    fixture.detectChanges();
    expect(compiled.querySelector('main.dex')?.getAttribute('data-gen')).toBe('1');
    expect(compiled.querySelector('main.dex')?.getAttribute('data-style')).toBe('rby');

    const all = compiled.querySelector('#generation-all') as HTMLInputElement;
    all.checked = true;
    all.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    await fixture.whenStable();
    const restored = http.match((request) => request.url === '/api/pokemon');
    expect(restored.some((request) => !request.request.params.has('generation'))).toBe(true);
    for (const request of restored) {
      request.flush(pokemonPage());
    }
    await fixture.whenStable();
    fixture.detectChanges();
    expect(compiled.querySelector('main.dex')?.getAttribute('data-gen')).toBeNull();
    expect(compiled.querySelector('main.dex')?.getAttribute('data-style')).toBe('bw');

    const styles = [
      ['2', 'gsc'],
      ['3', 'rse'],
      ['4', 'dppt'],
      ['5', 'bw'],
    ] as const;
    for (const [id, style] of styles) {
      const input = compiled.querySelector(`#generation-${id}`) as HTMLInputElement;
      input.checked = true;
      input.dispatchEvent(new Event('change'));
      fixture.detectChanges();
      await fixture.whenStable();
      const pending = http.match((request) => request.url === '/api/pokemon');
      for (const request of pending) {
        request.flush(pokemonPage());
      }
      await fixture.whenStable();
      fixture.detectChanges();
      expect(compiled.querySelector('main.dex')?.getAttribute('data-gen')).toBe(id);
      expect(compiled.querySelector('main.dex')?.getAttribute('data-style')).toBe(style);
    }
    fixture.destroy();
  });
});
