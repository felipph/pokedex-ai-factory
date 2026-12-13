import { Location } from '@angular/common';
import { provideLocationMocks } from '@angular/common/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NavigationEnd, Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { DexHistory } from './dex-history.service';

@Component({ selector: 'app-blank', template: '' })
class Blank {}

describe('DexHistory', () => {
  let history: DexHistory;
  let location: Location;
  let router: Router;
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: '', component: Blank },
          { path: 'pokemon/:id', component: Blank },
          { path: 'sync', component: Blank },
        ]),
        provideLocationMocks(),
      ],
    }).compileComponents();

    history = TestBed.inject(DexHistory);
    location = TestBed.inject(Location);
    router = TestBed.inject(Router);
    const initial = nextNavigationEnd(router);
    router.initialNavigation();
    await initial;
    harness = await RouterTestingHarness.create();
  });

  it('starts at the root, increments on push, and keeps depth on replaceUrl', async () => {
    expect(history.canGoBack()).toBe(false);

    await router.navigateByUrl('/sync', { replaceUrl: true });
    expect(router.url).toBe('/sync');
    expect(history.canGoBack()).toBe(false);

    await harness.navigateByUrl('/pokemon/1');
    expect(history.canGoBack()).toBe(true);

    await router.navigateByUrl('/sync', { replaceUrl: true });
    expect(router.url).toBe('/sync');
    expect(history.canGoBack()).toBe(true);
  });

  it('restores depth on popstate, including forward', async () => {
    await harness.navigateByUrl('/pokemon/1');
    await harness.navigateByUrl('/sync');
    expect(history.canGoBack()).toBe(true);

    await pop();
    expect(router.url).toBe('/pokemon/1');
    expect(history.canGoBack()).toBe(true);

    await pop();
    expect(router.url).toBe('/');
    expect(history.canGoBack()).toBe(false);

    await popForward();
    expect(router.url).toBe('/pokemon/1');
    expect(history.canGoBack()).toBe(true);
  });

  it('back() calls Location.back when there is history', async () => {
    await harness.navigateByUrl('/pokemon/1');
    expect(history.canGoBack()).toBe(true);
    const back = vi.spyOn(location, 'back');

    history.back();

    expect(back).toHaveBeenCalledOnce();
  });

  it('back() goes home when the stack is at the root', () => {
    const back = vi.spyOn(location, 'back');
    const navigate = vi.spyOn(router, 'navigateByUrl');

    history.back();

    expect(history.canGoBack()).toBe(false);
    expect(back).not.toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith('/');
  });

  async function pop(): Promise<void> {
    const done = nextNavigationEnd(router);
    location.back();
    await done;
  }

  async function popForward(): Promise<void> {
    const done = nextNavigationEnd(router);
    location.forward();
    await done;
  }
});

function nextNavigationEnd(router: Router): Promise<void> {
  return new Promise((resolve) => {
    const subscription = router.events.subscribe((event) => {
      if (event instanceof NavigationEnd) {
        subscription.unsubscribe();
        resolve();
      }
    });
  });
}
