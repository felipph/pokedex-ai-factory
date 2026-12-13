export const REGION_LABELS: Record<string, string> = {
  kanto: 'Kanto',
  johto: 'Johto',
  hoenn: 'Hoenn',
  sinnoh: 'Sinnoh',
  unova: 'Unova',
  kalos: 'Kalos',
  alola: 'Alola',
  galar: 'Galar',
  hisui: 'Hisui',
  paldea: 'Paldea',
  desconhecida: 'Região desconhecida',
};

export function readablePlace(slug: string): string {
  const cleaned = slug
    .trim()
    .toLowerCase()
    .replace(/-area$/, '')
    .replace(/^(?:kanto-)?route-(\d+)$/, 'rota $1')
    .replace(/^mt-/, 'mt. ')
    .replace(/-/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.replace(
    /(^|\s)(\p{L})/gu,
    (_, lead: string, letter: string) => lead + letter.toUpperCase(),
  );
}

export function regionKey(region: string | null | undefined): string {
  const key = (region ?? '').trim().toLowerCase();
  return key === '' ? 'desconhecida' : key;
}

export function regionLabel(region: string): string {
  return REGION_LABELS[regionKey(region)] ?? readablePlace(region);
}
