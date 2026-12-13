import { DestroyRef, Injectable, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { fromEvent } from 'rxjs';
import { DexCommand, DexHandler, commandForKey } from './dex-input';
import { DexHistory } from './dex-history.service';

@Injectable({ providedIn: 'root' })
export class DexControls {
  private readonly history = inject(DexHistory);
  private readonly destroyRef = inject(DestroyRef);
  private readonly handlers: DexHandler[] = [];
  private listening = false;

  listen(): void {
    if (this.listening) {
      return;
    }
    this.listening = true;
    fromEvent<KeyboardEvent>(document, 'keydown')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((event) => {
        const command = commandForKey(event);
        if (command && this.press(command)) {
          event.preventDefault();
        }
      });
  }

  bind(handler: DexHandler, destroyRef: DestroyRef): void {
    this.handlers.push(handler);
    destroyRef.onDestroy(() => {
      const index = this.handlers.lastIndexOf(handler);
      if (index >= 0) {
        this.handlers.splice(index, 1);
      }
    });
  }

  press(command: DexCommand): boolean {
    const handler = this.handlers.at(-1);
    if (handler?.(command)) {
      return true;
    }
    if (command === 'b') {
      this.history.back();
      return true;
    }
    return false;
  }
}
