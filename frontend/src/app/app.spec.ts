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

  function flushPanelStatus(): void {
    http
      .match((request) => request.method === 'GET' && request.url === '/api/sync')
      .forEach((request) => request.flush(idleStatus));
  }

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    flushPanelStatus();
    expect(fixture.componentInstance).toBeTruthy();
    fixture.destroy();
  });

  it('renders the Pokédex title, the sync panel above the outlet', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    flushPanelStatus();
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
