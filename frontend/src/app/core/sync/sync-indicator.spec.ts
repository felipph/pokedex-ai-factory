import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject } from 'rxjs';
import { syncStatus } from '../../../testing/sync-fixtures';
import { routes } from '../../app.routes';
import { SYNC_STATUS_POLL } from './sync-status-poll';
import { SyncIndicator } from './sync-indicator';
import { SyncStatusStore } from './sync-status.store';

describe('SyncIndicator', () => {
  let fixture: ComponentFixture<SyncIndicator>;
  let http: HttpTestingController;
  let poll: Subject<number>;

  beforeEach(async () => {
    poll = new Subject<number>();
    await TestBed.configureTestingModule({
      imports: [SyncIndicator],
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: SYNC_STATUS_POLL, useValue: poll },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(SyncIndicator);
  });

  afterEach(() => {
    fixture.destroy();
    http.verify();
  });

  function view(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  it('stays dark and exposes no link when sync is not running', () => {
    fixture.detectChanges();

    const indicator = view().querySelector('.sync-indicator');
    expect(view().querySelector('a')).toBeNull();
    expect(indicator?.getAttribute('aria-hidden')).toBe('true');
    expect(indicator?.classList.contains('is-on')).toBe(false);
    expect(view().querySelector('.led-lens')).not.toBeNull();
    expect(view().querySelector('.led-red')).not.toBeNull();
    expect(view().querySelector('.led-yellow')).not.toBeNull();
    expect(view().querySelector('.led-green')).not.toBeNull();
  });

  it('links to /sync with an accessible name while RUNNING', () => {
    TestBed.inject(SyncStatusStore).load();
    http
      .expectOne((request) => request.method === 'GET' && request.url === '/api/sync')
      .flush(
        syncStatus({
          state: 'RUNNING',
          phase: 'FETCHING_POKEMON',
          processed: 5,
          total: 20,
        }),
      );
    fixture.detectChanges();

    const link = view().querySelector('a.sync-indicator');
    expect(link?.getAttribute('href')).toBe('/sync');
    expect(link?.getAttribute('aria-label')).toBe('Sincronização em andamento. Abrir Sync.');
    expect(link?.getAttribute('rel')).toBe('noopener noreferrer');
    expect(link?.classList.contains('is-on')).toBe(true);
    expect(link?.hasAttribute('aria-hidden')).toBe(false);
    expect(view().querySelector('.led-lens')).not.toBeNull();
  });
});
