import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { App } from './app';
import { routes } from './app.routes';
import { GenerationSelection } from './generation/generation';
import { SYNC_STATUS_POLL } from './sync/sync-status-poll';

const idleStatus = {
  state: 'IDLE',
  finishedAt: null,
  message: null,
  importedCount: null,
};

const runningStatus = {
  state: 'RUNNING',
  finishedAt: null,
  message: null,
  importedCount: null,
};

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
      req.flush({ page: 0, size: 20, totalElements: 0, totalPages: 0, items: [] });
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

  it('renders the Pokédex title, the sync panel above the outlet', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    flushInitialRequests(http);
    await fixture.whenStable();
    flushInitialRequests(http);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    const title = compiled.querySelector('h1');
    const panel = compiled.querySelector('app-sync-panel');
    const outlet = compiled.querySelector('router-outlet');

    expect(title?.textContent).toContain('Pokédex');
    expect(panel).not.toBeNull();
    expect(outlet).not.toBeNull();
    expect(panel!.compareDocumentPosition(outlet!) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    const dex = compiled.querySelector('main.dex');
    expect(dex?.getAttribute('data-gen')).toBeNull();
    expect(dex?.classList.contains('is-syncing')).toBe(false);
    expect(compiled.querySelector('.led-lens')).not.toBeNull();
    expect(compiled.querySelector('.led-red')).not.toBeNull();
    expect(compiled.querySelector('.led-yellow')).not.toBeNull();
    expect(compiled.querySelector('.led-green')).not.toBeNull();
    expect(compiled.querySelector('.dex-bezel')).not.toBeNull();
    expect(compiled.querySelector('.dpad')).not.toBeNull();
    expect(compiled.querySelector('.dex-controls')?.getAttribute('aria-hidden')).toBe('true');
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
    expect(compiled.querySelector('main.dex')?.classList.contains('is-syncing')).toBe(true);

    const gen1 = compiled.querySelector('#generation-1') as HTMLInputElement;
    gen1.checked = true;
    gen1.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    await fixture.whenStable();

    const pending = http.match((request) => request.url === '/api/pokemon');
    expect(pending.some((request) => request.request.params.get('generation') === '1')).toBe(true);
    for (const request of pending) {
      request.flush({ page: 0, size: 20, totalElements: 0, totalPages: 0, items: [] });
    }
    await fixture.whenStable();
    fixture.detectChanges();
    expect(compiled.querySelector('main.dex')?.getAttribute('data-gen')).toBe('1');

    const all = compiled.querySelector('#generation-all') as HTMLInputElement;
    all.checked = true;
    all.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    await fixture.whenStable();
    const restored = http.match((request) => request.url === '/api/pokemon');
    expect(restored.some((request) => !request.request.params.has('generation'))).toBe(true);
    for (const request of restored) {
      request.flush({ page: 0, size: 20, totalElements: 0, totalPages: 0, items: [] });
    }
    await fixture.whenStable();
    fixture.detectChanges();
    expect(compiled.querySelector('main.dex')?.getAttribute('data-gen')).toBeNull();
    fixture.destroy();
  });
});
