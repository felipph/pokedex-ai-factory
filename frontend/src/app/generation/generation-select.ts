import { Component, inject } from '@angular/core';
import { GENERATIONS, GenerationSelection } from './generation';

@Component({
  selector: 'app-generation-select',
  templateUrl: './generation-select.html',
  styleUrl: './generation-select.css',
})
export class GenerationSelect {
  private readonly selection = inject(GenerationSelection);

  protected readonly options = GENERATIONS;
  protected readonly current = this.selection.current;

  protected inputId(id: string): string {
    return `generation-${id}`;
  }

  protected onChange(event: Event): void {
    this.selection.select((event.target as HTMLInputElement).value);
  }
}
