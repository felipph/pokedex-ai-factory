import { TestBed } from '@angular/core/testing';
import { SyncPanel } from './sync-panel';

describe('SyncPanel', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SyncPanel],
    }).compileComponents();
  });

  it('renders a stub without a sync action', async () => {
    const fixture = TestBed.createComponent(SyncPanel);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    const heading = compiled.querySelector('h2');

    expect(heading?.textContent).toContain('Sincronização');
    expect(heading?.id).toBe('sync-panel-title');
    expect(compiled.querySelector('section')?.getAttribute('aria-labelledby')).toBe(
      'sync-panel-title',
    );
    expect(compiled.querySelector('button')).toBeNull();
    expect(compiled.textContent).toContain('Painel ainda sem ação de sincronizar.');
  });
});
