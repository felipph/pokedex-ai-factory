import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { SyncCatalogRefresh } from '../../core/sync/sync-catalog-refresh';
import { SYNC_STATUS_POLL } from '../../core/sync/sync-status-poll';
import { SyncStatusStore } from '../../core/sync/sync-status.store';
import { syncStatus } from '../../../testing/sync-fixtures';
import { SyncPage } from './sync-page';

const idle = syncStatus();
const running = syncStatus({ state: 'RUNNING' });
const finishedAt = '2026-06-01T15:30:00.000Z';
const success = syncStatus({
  state: 'SUCCESS',
  finishedAt,
  importedCount: 151,
});

describe('SyncPage', () => {
  let poll: Subject<number>;
  let http: HttpTestingController;
  let fixture: ComponentFixture<SyncPage>;
  let notices: number;

  beforeEach(async () => {
    poll = new Subject<number>();
    notices = 0;
    await TestBed.configureTestingModule({
      imports: [SyncPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: SYNC_STATUS_POLL, useValue: poll },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(SyncCatalogRefresh).refreshed$.subscribe(() => notices++);
    fixture = TestBed.createComponent(SyncPage);
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
    http.verify();
  });

  function view(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function text(): string {
    return view().textContent ?? '';
  }

  function button(): HTMLButtonElement {
    const found = view().querySelector('button');
    if (!found) {
      throw new Error('sync button missing');
    }
    return found;
  }

  function limitInput(): HTMLInputElement {
    const found = view().querySelector('#sync-limit');
    if (!(found instanceof HTMLInputElement)) {
      throw new Error('limit field missing');
    }
    return found;
  }

  function statusGet() {
    return http.expectOne((request) => request.method === 'GET' && request.url === '/api/sync');
  }

  function syncPost() {
    return http.expectOne((request) => request.method === 'POST' && request.url === '/api/sync');
  }

  async function settle(): Promise<void> {
    await fixture.whenStable();
  }

  function typeLimit(value: string): void {
    const input = limitInput();
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  function submit(): void {
    view()
      .querySelector('form')
      ?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  }

  it('shows IDLE in Portuguese with an enabled sync action', async () => {
    statusGet().flush(idle);
    await settle();

    const heading = view().querySelector('h2');
    expect(heading?.textContent).toContain('Sincronização');
    expect(heading?.id).toBe('sync-panel-title');
    expect(view().querySelector('section')?.getAttribute('aria-labelledby')).toBe(
      'sync-panel-title',
    );
    expect(view().querySelector('label')?.getAttribute('for')).toBe('sync-limit');
    expect(limitInput().placeholder).toBe('Padrão: 151');
    expect(limitInput().disabled).toBe(false);
    expect(button().disabled).toBe(false);
    expect(button().textContent).toContain('Sincronizar');
    expect(text()).toContain('O catálogo ainda não foi sincronizado.');
    expect(view().querySelector('[role="alert"]')).toBeNull();
    expect(notices).toBe(0);
  });

  it('shows a loading status until the first response arrives', async () => {
    fixture.detectChanges();
    expect(text()).toContain('Carregando o status da sincronização.');
    expect(button().disabled).toBe(true);
    expect(view().querySelector('section')?.getAttribute('aria-busy')).toBe('true');

    statusGet().flush(idle);
    await settle();
    expect(button().disabled).toBe(false);
    expect(view().querySelector('section')?.hasAttribute('aria-busy')).toBe(false);
  });

  it('posts /api/sync without limit when the field is empty', async () => {
    statusGet().flush(idle);
    await settle();

    submit();
    const request = syncPost();
    expect(request.request.body).toBeNull();
    expect(request.request.params.has('limit')).toBe(false);
    expect(request.request.urlWithParams).toBe('/api/sync');
    request.flush(running);
    await settle();

    expect(button().disabled).toBe(true);
    expect(limitInput().disabled).toBe(true);
    expect(text()).toContain('Sincronização em andamento.');
    expect(text()).not.toContain('O catálogo ainda não foi sincronizado.');
  });

  it('posts the raw limit text when the field is filled with all', async () => {
    statusGet().flush(idle);
    await settle();
    typeLimit('all');

    submit();
    const request = syncPost();
    expect(request.request.params.get('limit')).toBe('all');
    expect(request.request.urlWithParams).toBe('/api/sync?limit=all');
    request.flush(running);
    await settle();

    expect(button().disabled).toBe(true);
  });

  it('sends a filled limit unchanged', async () => {
    statusGet().flush(idle);
    await settle();
    typeLimit('All');

    submit();
    const request = syncPost();
    expect(request.request.params.get('limit')).toBe('All');
    request.flush(running);
    await settle();
  });

  it('does not start a second sync while the first request is in flight', async () => {
    statusGet().flush(idle);
    await settle();

    submit();
    submit();
    const posts = http.match((request) => request.method === 'POST' && request.url === '/api/sync');
    expect(posts).toHaveLength(1);
    posts[0].flush(running);
    await settle();
    expect(button().disabled).toBe(true);
  });

  it('disables the button while RUNNING and polls until SUCCESS', async () => {
    statusGet().flush(running);
    await settle();

    expect(button().disabled).toBe(true);
    expect(text()).toContain('Sincronização em andamento.');
    expect(TestBed.inject(SyncStatusStore).running()).toBe(true);
    expect(notices).toBe(0);

    poll.next(0);
    statusGet().flush(running);
    await settle();
    expect(button().disabled).toBe(true);
    expect(notices).toBe(0);

    poll.next(1);
    statusGet().flush(success);
    await settle();

    expect(text()).toContain('Sincronização concluída.');
    expect(text()).toContain(new Date(finishedAt).toLocaleString('pt-BR'));
    expect(view().querySelector('time')?.getAttribute('datetime')).toBe(finishedAt);
    expect(text()).toContain('151 Pokémon importados.');
    expect(button().disabled).toBe(false);
    expect(TestBed.inject(SyncStatusStore).running()).toBe(false);
    expect(notices).toBe(1);

    poll.next(2);
    http.expectNone((request) => request.method === 'GET' && request.url === '/api/sync');
  });

  it('shows SUCCESS date from the current status without reloading the catalog', async () => {
    statusGet().flush(success);
    await settle();

    expect(text()).toContain('Sincronização concluída.');
    expect(text()).toContain(new Date(finishedAt).toLocaleString('pt-BR'));
    expect(text()).toContain('151 Pokémon importados.');
    expect(button().disabled).toBe(false);
    expect(notices).toBe(0);
  });

  it('uses the singular import label and keeps an invalid timestamp visible', async () => {
    statusGet().flush({
      state: 'SUCCESS',
      finishedAt: 'not-a-date',
      message: null,
      importedCount: 1,
    });
    await settle();

    expect(text()).toContain('not-a-date');
    expect(text()).toContain('1 Pokémon importado.');
    expect(view().querySelector('time')?.getAttribute('datetime')).toBe('not-a-date');
  });

  it('omits the import count when the status has none', async () => {
    statusGet().flush({ ...success, importedCount: null, finishedAt: null });
    await settle();

    expect(text()).toContain('Sincronização concluída.');
    expect(text()).not.toContain('importado');
    expect(view().querySelector('time')).toBeNull();
  });

  it('shows the backend message for ERROR', async () => {
    statusGet().flush({
      state: 'ERROR',
      finishedAt: '2026-06-01T15:30:00.000Z',
      message: 'Sincronização interrompida.',
      importedCount: null,
    });
    await settle();

    expect(text()).toContain('Sincronização interrompida.');
    expect(text()).not.toContain('O catálogo ainda não foi sincronizado.');
    expect(text()).not.toContain('Sincronização concluída.');
    expect(button().disabled).toBe(false);
    expect(notices).toBe(0);
  });

  it('uses a fallback when ERROR has no message', async () => {
    statusGet().flush({
      state: 'ERROR',
      finishedAt: null,
      message: null,
      importedCount: null,
    });
    await settle();

    expect(text()).toContain('A sincronização falhou.');
  });

  it('shows a 400 message and keeps the previous status', async () => {
    statusGet().flush(idle);
    await settle();
    typeLimit('0');
    submit();

    syncPost().flush(
      { message: 'Limite inválido. Use um inteiro positivo ou all.' },
      { status: 400, statusText: 'Bad Request' },
    );
    await settle();

    expect(text()).toContain('Limite inválido. Use um inteiro positivo ou all.');
    expect(text()).toContain('O catálogo ainda não foi sincronizado.');
    expect(view().querySelector('[role="alert"]')?.textContent).toContain(
      'Limite inválido. Use um inteiro positivo ou all.',
    );
    expect(button().disabled).toBe(false);
    expect(notices).toBe(0);
  });

  it('keeps a 400 with an empty message from clearing the previous status', async () => {
    statusGet().flush(success);
    await settle();
    submit();

    syncPost().flush({ message: '   ' }, { status: 400, statusText: 'Bad Request' });
    await settle();

    expect(text()).toContain('Não foi possível iniciar a sincronização.');
    expect(text()).toContain('Sincronização concluída.');
    expect(text()).toContain(new Date(finishedAt).toLocaleString('pt-BR'));
    expect(notices).toBe(0);
  });

  it('shows a 409 message without treating the catalog as empty', async () => {
    statusGet().flush(success);
    await settle();
    submit();

    syncPost().flush(
      { message: 'Já existe uma sincronização em andamento.' },
      { status: 409, statusText: 'Conflict' },
    );
    await settle();

    expect(text()).toContain('Já existe uma sincronização em andamento.');
    expect(text()).toContain('Sincronização concluída.');
    expect(text()).toContain(new Date(finishedAt).toLocaleString('pt-BR'));
    expect(text()).toContain('151 Pokémon importados.');
    expect(text()).not.toContain('O catálogo ainda não foi sincronizado.');
    expect(button().disabled).toBe(false);
    expect(notices).toBe(0);
  });

  it('shows a load failure instead of the empty catalog', async () => {
    statusGet().flush(
      { message: 'Não foi possível ler o status.' },
      { status: 500, statusText: 'Server Error' },
    );
    await settle();

    expect(text()).toContain('Não foi possível ler o status.');
    expect(text()).not.toContain('O catálogo ainda não foi sincronizado.');
    expect(button().disabled).toBe(false);
  });

  it('keeps RUNNING when a poll fails and does not call the catalog empty', async () => {
    statusGet().flush(running);
    await settle();

    poll.next(0);
    statusGet().flush(
      { message: 'Falha ao consultar.' },
      { status: 500, statusText: 'Server Error' },
    );
    await settle();

    expect(text()).toContain('Sincronização em andamento.');
    expect(TestBed.inject(SyncStatusStore).running()).toBe(true);
    expect(text()).toContain('Falha ao consultar.');
    expect(text()).not.toContain('O catálogo ainda não foi sincronizado.');
    expect(button().disabled).toBe(true);

    poll.next(1);
    statusGet().flush(success);
    await settle();
    expect(text()).not.toContain('Falha ao consultar.');
    expect(notices).toBe(1);
  });

  it('shows the phase label and an indeterminate bar while the total is unknown', async () => {
    statusGet().flush(
      syncStatus({
        state: 'RUNNING',
        phase: 'LISTING_SPECIES',
        processed: 0,
        total: 0,
      }),
    );
    await settle();

    expect(text()).toContain('Sincronização em andamento: Listando espécies.');
    const bar = view().querySelector('[role="progressbar"]');
    expect(bar?.getAttribute('aria-label')).toBe('Progresso da sincronização');
    expect(bar?.hasAttribute('aria-valuenow')).toBe(false);
    expect(bar?.classList.contains('is-indeterminate')).toBe(true);
    expect(text()).not.toContain('%');
    expect(button().disabled).toBe(true);
  });

  it('raises aria-valuenow across polls and then shows the imported count', async () => {
    statusGet().flush(
      syncStatus({
        state: 'RUNNING',
        phase: 'FETCHING_POKEMON',
        processed: 0,
        total: 20,
      }),
    );
    await settle();

    const bar = () => {
      const found = view().querySelector('[role="progressbar"]');
      if (!(found instanceof HTMLElement)) {
        throw new Error('progress bar missing');
      }
      return found;
    };
    expect(text()).toContain('Sincronização em andamento: Baixando Pokémon.');
    expect(bar().getAttribute('aria-valuenow')).toBe('0');
    expect(bar().getAttribute('aria-valuetext')).toBe('0% (0 de 20)');
    expect(text()).toContain('0% (0 de 20)');

    poll.next(0);
    statusGet().flush(
      syncStatus({
        state: 'RUNNING',
        phase: 'FETCHING_POKEMON',
        processed: 5,
        total: 20,
      }),
    );
    await settle();
    expect(bar().getAttribute('aria-valuenow')).toBe('25');
    expect(text()).toContain('25% (5 de 20)');

    poll.next(1);
    statusGet().flush(success);
    await settle();
    expect(view().querySelector('[role="progressbar"]')).toBeNull();
    expect(text()).toContain('Sincronização concluída.');
    expect(text()).toContain('151 Pokémon importados.');
    expect(notices).toBe(1);
  });
});
