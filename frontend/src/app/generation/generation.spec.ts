import { TestBed } from '@angular/core/testing';
import { catalogGenerations, GENERATIONS, GenerationSelection } from './generation';

describe('GenerationSelection', () => {
  let selection: GenerationSelection;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    selection = TestBed.inject(GenerationSelection);
  });

  it('starts on every generation and lists Todas plus Gen 1 through Gen 5+', () => {
    expect(selection.current()).toBe('all');
    expect(GENERATIONS.map((generation) => generation.label)).toEqual([
      'Todas',
      'Gen 1 Kanto',
      'Gen 2 Johto',
      'Gen 3 Hoenn',
      'Gen 4 Sinnoh',
      'Gen 5+ Unova/Moderna',
    ]);
  });

  it('stores a known generation and ignores an unknown value', () => {
    selection.select('4');
    expect(selection.current()).toBe('4');
    selection.select('4');
    expect(selection.current()).toBe('4');

    selection.select('9');
    expect(selection.current()).toBe('4');

    selection.select('all');
    expect(selection.current()).toBe('all');
  });

  it('maps Gen 5+ to generations 5 through 9 and the others to one generation', () => {
    expect(catalogGenerations('all')).toBeNull();
    expect(catalogGenerations('1')).toEqual([1]);
    expect(catalogGenerations('4')).toEqual([4]);
    expect(catalogGenerations('5')).toEqual([5, 6, 7, 8, 9]);
  });
});
