import { Injectable, signal } from '@angular/core';

/** True while the sync panel is showing a RUNNING status. The shell pulses its LEDs from this. */
@Injectable({ providedIn: 'root' })
export class SyncActivity {
  readonly running = signal(false);

  setRunning(running: boolean): void {
    this.running.set(running);
  }
}
