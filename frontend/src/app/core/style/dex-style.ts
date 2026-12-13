import { GenerationId } from '../generation/generation';

export type DexStyle = 'rby' | 'gsc' | 'rse' | 'dppt' | 'bw';

export const DEX_STYLES: readonly { id: DexStyle; label: string }[] = [
  { id: 'rby', label: 'Red/Blue/Yellow' },
  { id: 'gsc', label: 'Gold/Silver/Crystal' },
  { id: 'rse', label: 'Ruby/Sapphire/Emerald' },
  { id: 'dppt', label: 'Diamond/Pearl/Platinum' },
  { id: 'bw', label: 'Black/White' },
];

/** Estilo de jogo da geração. Gen 5+ e Todas usam Black/White. */
export function styleFor(gen: GenerationId): DexStyle {
  switch (gen) {
    case '1':
      return 'rby';
    case '2':
      return 'gsc';
    case '3':
      return 'rse';
    case '4':
      return 'dppt';
    case '5':
    case 'all':
      return 'bw';
  }
}
