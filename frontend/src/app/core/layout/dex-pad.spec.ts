import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DexCommand } from '../navigation/dex-input';
import { DexControls } from '../navigation/dex-controls.service';
import { DexPad } from './dex-pad';

const NAMES = [
  'Cima',
  'Baixo',
  'Esquerda',
  'Direita',
  'Botão A: abrir ou confirmar',
  'Botão B: voltar',
] as const;

const COMMANDS: DexCommand[] = ['up', 'down', 'left', 'right', 'a', 'b'];

describe('DexPad', () => {
  let fixture: ComponentFixture<DexPad>;
  let press: ReturnType<typeof vi.fn<(command: DexCommand) => boolean>>;

  beforeEach(async () => {
    press = vi.fn<(command: DexCommand) => boolean>(() => true);
    await TestBed.configureTestingModule({
      imports: [DexPad],
      providers: [{ provide: DexControls, useValue: { press } }],
    }).compileComponents();
    fixture = TestBed.createComponent(DexPad);
    fixture.detectChanges();
  });

  it('exposes six named, focusable buttons and presses the matching command', () => {
    const root = fixture.nativeElement as HTMLElement;
    expect(root.getAttribute('role')).toBe('group');
    expect(root.getAttribute('aria-label')).toBe('Controles');
    expect(root.innerHTML).not.toContain('aria-hidden');

    const buttons = [...root.querySelectorAll('button')];
    expect(buttons).toHaveLength(6);

    for (const [index, name] of NAMES.entries()) {
      const button = buttons[index];
      if (!(button instanceof HTMLButtonElement)) {
        throw new Error(`missing button ${name}`);
      }
      expect(button.getAttribute('aria-label')).toBe(name);
      expect(button.tabIndex).toBe(0);
      button.focus();
      expect(document.activeElement).toBe(button);
      button.click();
    }

    expect(press.mock.calls.map((call) => call[0])).toEqual(COMMANDS);
  });
});
