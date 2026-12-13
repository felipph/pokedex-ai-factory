import { Component, DestroyRef, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { DexCommand } from './dex-input';
import { DexControls } from './dex-controls.service';
import { DexHistory } from './dex-history.service';

@Component({ selector: 'app-dex-handler', template: '' })
class DexHandlerHost {
  readonly seen: DexCommand[] = [];
  consume = false;

  constructor() {
    inject(DexControls).bind((command) => {
      this.seen.push(command);
      return this.consume;
    }, inject(DestroyRef));
  }
}

describe('DexControls', () => {
  let controls: DexControls;
  let history: { back: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    history = { back: vi.fn() };
    TestBed.configureTestingModule({
      providers: [{ provide: DexHistory, useValue: history }],
    });
    controls = TestBed.inject(DexControls);
  });

  it('gives the command to the top handler and returns to the previous one on destroy', () => {
    const first = TestBed.createComponent(DexHandlerHost);
    const second = TestBed.createComponent(DexHandlerHost);

    expect(controls.press('up')).toBe(false);
    expect(second.componentInstance.seen).toEqual(['up']);
    expect(first.componentInstance.seen).toEqual([]);

    second.componentInstance.consume = true;
    expect(controls.press('left')).toBe(true);
    expect(first.componentInstance.seen).toEqual([]);
    expect(history.back).not.toHaveBeenCalled();

    second.destroy();
    expect(controls.press('down')).toBe(false);
    expect(first.componentInstance.seen).toEqual(['down']);
    first.destroy();
  });

  it('falls back to history on an unconsumed b, including press() from the pad', () => {
    const host = TestBed.createComponent(DexHandlerHost);

    expect(controls.press('b')).toBe(true);
    expect(controls.press('a')).toBe(false);
    expect(history.back).toHaveBeenCalledOnce();

    host.componentInstance.consume = true;
    expect(controls.press('b')).toBe(true);
    expect(history.back).toHaveBeenCalledOnce();
    host.destroy();
  });

  it('calls history.back when nobody is bound and b is pressed', () => {
    expect(controls.press('b')).toBe(true);
    expect(controls.press('right')).toBe(false);
    expect(history.back).toHaveBeenCalledOnce();
  });

  it('prevents the default only when the command is consumed', () => {
    const host = bindHost();
    host.consume = true;
    controls.listen();
    controls.listen();

    const consumed = dispatch('ArrowUp');
    expect(consumed.defaultPrevented).toBe(true);
    expect(host.seen).toEqual(['up']);

    host.consume = false;
    const ignored = dispatch('ArrowDown');
    expect(ignored.defaultPrevented).toBe(false);
    expect(history.back).not.toHaveBeenCalled();

    const back = dispatch('x');
    expect(back.defaultPrevented).toBe(true);
    expect(history.back).toHaveBeenCalledOnce();
    expect(host.seen).toEqual(['up', 'down', 'b']);
  });

  it('keeps a single document listener when listen() runs twice', () => {
    const host = bindHost();
    host.consume = true;
    controls.listen();
    controls.listen();

    dispatch('ArrowUp');

    expect(host.seen).toEqual(['up']);
  });

  function bindHost(): DexHandlerHost {
    return TestBed.createComponent(DexHandlerHost).componentInstance;
  }
});

function dispatch(key: string): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  document.dispatchEvent(event);
  return event;
}
