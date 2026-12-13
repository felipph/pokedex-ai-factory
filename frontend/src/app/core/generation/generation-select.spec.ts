import { ComponentFixture, TestBed } from '@angular/core/testing';
import { GenerationSelect } from './generation-select';
import { GenerationSelection } from './generation';

describe('GenerationSelect', () => {
  let fixture: ComponentFixture<GenerationSelect>;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [GenerationSelect],
    }).compileComponents();
    fixture = TestBed.createComponent(GenerationSelect);
    fixture.detectChanges();
  });

  function view(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  it('exposes Todas and each generation as one radio group', () => {
    const radios = [...view().querySelectorAll('input[type="radio"]')] as HTMLInputElement[];

    expect(view().querySelector('legend')?.textContent).toContain('Geração');
    expect(radios.map((radio) => radio.value)).toEqual(['all', '1', '2', '3', '4', '5']);
    expect(radios.every((radio) => radio.name === 'generation')).toBe(true);
    expect(radios.find((radio) => radio.checked)?.value).toBe('all');
    expect(view().querySelector('label[for="generation-5"]')?.textContent).toContain(
      'Gen 5+ Unova/Moderna',
    );
  });

  it('checks the chosen generation and leaves Todas when another generation is stored', () => {
    const gen3 = view().querySelector('#generation-3') as HTMLInputElement;
    gen3.checked = true;
    gen3.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(TestBed.inject(GenerationSelection).current()).toBe('3');
    expect(gen3.checked).toBe(true);
    expect((view().querySelector('#generation-all') as HTMLInputElement).checked).toBe(false);
  });
});
