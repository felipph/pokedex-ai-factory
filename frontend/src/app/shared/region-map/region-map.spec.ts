import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RegionMap } from './region-map';

@Component({
  imports: [RegionMap],
  template: `
    <app-region-map [region]="region()">
      <p class="projected">Locais da região</p>
    </app-region-map>
  `,
})
class Host {
  readonly region = signal('kanto');
}

describe('RegionMap', () => {
  let fixture: ComponentFixture<Host>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  it('renders the map image, the credit and the projected list', () => {
    const image = root().querySelector('img') as HTMLImageElement;

    expect(image.getAttribute('src')).toBe('/maps/kanto.webp');
    expect(image.getAttribute('srcset')).toBe('/maps/kanto-960.webp 960w, /maps/kanto.webp 1600w');
    expect(image.getAttribute('sizes')).toBe(
      '(max-width: 600px) calc(100vw - 3rem), min(36rem, 42vw)',
    );
    expect(image.getAttribute('width')).toBe('1600');
    expect(image.getAttribute('height')).toBe('1131');
    expect(image.getAttribute('alt')).toBe('Mapa de Kanto');
    expect(root().textContent).toContain('Fonte: Bulbapedia');
    expect(root().querySelector('.projected')?.textContent).toContain('Locais da região');
    expect(root().textContent).not.toContain('Mapa indisponível.');
  });

  it('shows the unavailable message when the image fails and keeps the projected list', () => {
    const image = root().querySelector('img') as HTMLImageElement;
    image.dispatchEvent(new Event('error'));
    fixture.detectChanges();

    expect(root().textContent).toContain('Mapa indisponível.');
    expect(root().querySelector('img')).toBeNull();
    expect(root().textContent).not.toContain('Fonte: Bulbapedia');
    expect(root().querySelector('.projected')?.textContent).toContain('Locais da região');
  });

  it('shows the unavailable message when the region has no asset', () => {
    fixture.componentInstance.region.set('orre');
    fixture.detectChanges();

    expect(root().querySelector('img')).toBeNull();
    expect(root().textContent).toContain('Mapa indisponível.');
    expect(root().querySelector('.projected')?.textContent).toContain('Locais da região');
  });

  it('clears the image error when the region changes', () => {
    const image = root().querySelector('img') as HTMLImageElement;
    image.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(root().textContent).toContain('Mapa indisponível.');

    fixture.componentInstance.region.set('johto');
    fixture.detectChanges();

    const next = root().querySelector('img') as HTMLImageElement;
    expect(next.getAttribute('src')).toBe('/maps/johto.webp');
    expect(next.getAttribute('alt')).toBe('Mapa de Johto');
    expect(root().textContent).toContain('Fonte: Bulbapedia');
    expect(root().textContent).not.toContain('Mapa indisponível.');
    expect(root().querySelector('.projected')).not.toBeNull();
  });
});
