import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { routes } from './app.routes';

const idleStatus = {
  state: 'IDLE',
  finishedAt: null,
  message: null,
  importedCount: null,
};

function flushInitialRequests(http: HttpTestingController): void {
  for (const req of http.match((request) => request.url.startsWith('/api/'))) {
    if (req.request.url === '/api/sync') {
      req.flush(idleStatus);
    } else if (req.request.url === '/api/pokemon/types') {
      req.flush([]);
    } else {
      req.flush({ page: 0, size: 20, totalElements: 0, totalPages: 0, items: [] });
    }
  }
}

describe('App', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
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
    fixture.destroy();
  });
});
