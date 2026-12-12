import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { SyncPanel } from './sync/sync-panel';

@Component({
  imports: [RouterOutlet, SyncPanel],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {}
