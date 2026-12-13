import { Component, computed, input, linkedSignal } from '@angular/core';
import { regionLabel } from '../places';
import { REGION_MAP_SIZES, regionMapAsset } from '../region-maps';

@Component({
  selector: 'app-region-map',
  templateUrl: './region-map.html',
  styleUrl: './region-map.css',
})
export class RegionMap {
  readonly region = input.required<string>();

  protected readonly asset = computed(() => regionMapAsset(this.region()));
  protected readonly label = computed(() => regionLabel(this.region()));
  protected readonly sizes = REGION_MAP_SIZES;
  /** Resets when `region` changes, including after an image error. */
  protected readonly failed = linkedSignal({
    source: () => this.region(),
    computation: () => false,
  });

  protected onImageError(): void {
    this.failed.set(true);
  }
}
