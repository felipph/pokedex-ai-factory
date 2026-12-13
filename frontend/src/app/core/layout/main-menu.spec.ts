import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { MainMenu } from './main-menu';

@Component({ selector: 'app-blank', template: '' })
class Blank {}

describe('MainMenu', () => {
  let fixture: ComponentFixture<MainMenu>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MainMenu],
      providers: [
        provideRouter([
          { path: '', component: Blank },
          { path: 'pokemon/:nationalNumber', component: Blank },
          { path: 'maps/:region', component: Blank },
          { path: 'sync', component: Blank },
          { path: 'other', component: Blank },
        ]),
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(MainMenu);
    fixture.detectChanges();
  });

  it('renders the three section links', () => {
    expect(href('Pokédex')).toBe('/');
    expect(href('Mapas')).toBe('/maps/kanto');
    expect(href('Sync')).toBe('/sync');
    expect(view().querySelector('nav')?.getAttribute('aria-label')).toBe('Menu principal');
  });

  it('marks Pokédex on the list and on a detail url', async () => {
    await go('/');
    expect(current('Pokédex')).toBe('page');
    expect(current('Mapas')).toBeNull();
    expect(current('Sync')).toBeNull();

    await go('/pokemon/25?page=moves');
    expect(current('Pokédex')).toBe('page');
    expect(current('Mapas')).toBeNull();
    expect(current('Sync')).toBeNull();
  });

  it('marks Mapas on /maps/*', async () => {
    await go('/maps/kanto');
    expect(current('Mapas')).toBe('page');
    expect(current('Pokédex')).toBeNull();
    expect(current('Sync')).toBeNull();
  });

  it('marks no section on an unrelated route', async () => {
    await go('/other');
    expect(current('Pokédex')).toBeNull();
    expect(current('Mapas')).toBeNull();
    expect(current('Sync')).toBeNull();
  });

  it('marks Sync on /sync', async () => {
    await go('/sync');
    expect(current('Sync')).toBe('page');
    expect(current('Pokédex')).toBeNull();
    expect(current('Mapas')).toBeNull();
  });

  function view(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function link(name: string): HTMLAnchorElement {
    const found = [...view().querySelectorAll('a')].find(
      (anchor) => anchor.textContent?.trim() === name,
    );
    if (!(found instanceof HTMLAnchorElement)) {
      throw new Error(`link ${name} not found`);
    }
    return found;
  }

  function href(name: string): string | null {
    return link(name).getAttribute('href');
  }

  function current(name: string): string | null {
    return link(name).getAttribute('aria-current');
  }

  async function go(url: string): Promise<void> {
    await TestBed.inject(Router).navigateByUrl(url);
    fixture.detectChanges();
  }
});
