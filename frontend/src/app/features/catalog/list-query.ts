import { ParamMap, Params } from '@angular/router';
import { GenerationId, isGenerationId } from '../../core/generation/generation';
import { DexCommand } from '../../core/navigation/dex-input';

/** Estado da lista. `page` é 0-based; na URL ele é 1-based. */
export interface ListQuery {
  q: string;
  type: string;
  gen: GenerationId;
  page: number;
  sel: number | null;
}

export type SelectionMove = { index: number } | { page: 'prev' | 'next' } | null;

export function parseListQuery(params: ParamMap): ListQuery {
  return {
    q: (params.get('q') ?? '').trim(),
    type: (params.get('type') ?? '').trim().toLowerCase(),
    gen: generationFrom(params.get('gen')),
    page: pageFrom(params.get('page')),
    sel: positiveInt(params.get('sel')),
  };
}

/** Defaults viram `null` para o router omiti-los da URL. */
export function toQueryParams(query: ListQuery): Params {
  const q = query.q.trim();
  const type = query.type.trim().toLowerCase();
  return {
    q: q === '' ? null : q,
    type: type === '' ? null : type,
    gen: query.gen === 'all' ? null : query.gen,
    page: query.page <= 0 ? null : query.page + 1,
    sel: query.sel == null || query.sel <= 0 ? null : query.sel,
  };
}

/**
 * Move a seleção num grid. `left` no primeiro item e `right` no último trocam
 * de página quando existe página vizinha. `up`/`down` andam `columns` e
 * param na borda. `a` e `b` não movem a seleção.
 */
export function moveSelection(
  index: number,
  command: DexCommand,
  columns: number,
  length: number,
  hasPrev: boolean,
  hasNext: boolean,
): SelectionMove {
  if (command === 'a' || command === 'b') {
    return null;
  }

  const step = columns > 0 ? columns : 1;
  if (length <= 0) {
    if (command === 'left' && hasPrev) {
      return { page: 'prev' };
    }
    if (command === 'right' && hasNext) {
      return { page: 'next' };
    }
    return null;
  }

  if (!Number.isInteger(index) || index < 0 || index >= length) {
    return { index: 0 };
  }

  if (command === 'left') {
    if (index === 0) {
      return hasPrev ? { page: 'prev' } : null;
    }
    return { index: index - 1 };
  }

  if (command === 'right') {
    if (index === length - 1) {
      return hasNext ? { page: 'next' } : null;
    }
    return { index: index + 1 };
  }

  if (command === 'up') {
    const next = index - step;
    return next < 0 ? null : { index: next };
  }

  const next = index + step;
  return next >= length ? null : { index: next };
}

function generationFrom(value: string | null): GenerationId {
  const candidate = (value ?? '').trim();
  return isGenerationId(candidate) ? candidate : 'all';
}

function pageFrom(value: string | null): number {
  const parsed = positiveInt(value);
  return parsed == null ? 0 : parsed - 1;
}

function positiveInt(value: string | null): number | null {
  if (value == null || !/^[1-9]\d*$/.test(value)) {
    return null;
  }
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : null;
}
