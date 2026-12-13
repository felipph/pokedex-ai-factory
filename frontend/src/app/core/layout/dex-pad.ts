import { Component, inject } from '@angular/core';
import { DexCommand } from '../navigation/dex-input';
import { DexControls } from '../navigation/dex-controls.service';

@Component({
  selector: 'app-dex-pad',
  host: {
    class: 'dex-controls',
    role: 'group',
    'aria-label': 'Controles',
  },
  templateUrl: './dex-pad.html',
  styleUrl: './dex-pad.css',
})
export class DexPad {
  private readonly controls = inject(DexControls);

  protected press(command: DexCommand): void {
    this.controls.press(command);
  }
}
