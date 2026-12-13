import { convertToParamMap, ParamMap } from '@angular/router';
import { DexCommand } from '../../core/navigation/dex-input';
import { ListQuery, moveSelection, parseListQuery, toQueryParams } from './list-query';

function params(values: Record<string, string>): ParamMap {
  return convertToParamMap(values);
}

function materialize(query: ListQuery): ParamMap {
  const entries: Record<string, string> = {};
  for (const [key, value] of Object.entries(toQueryParams(query))) {
    if (value != null) {
      entries[key] = String(value);
    }
  }
  return params(entries);
}

describe('parseListQuery', () => {
  const cases: [Record<string, string>, ListQuery][] = [
    [{}, { q: '', type: '', gen: 'all', page: 0, sel: null }],
    [{ q: '  pika  ' }, { q: 'pika', type: '', gen: 'all', page: 0, sel: null }],
    [{ q: 'pika chu' }, { q: 'pika chu', type: '', gen: 'all', page: 0, sel: null }],
    [{ type: 'Electric' }, { q: '', type: 'electric', gen: 'all', page: 0, sel: null }],
    [{ type: '  ' }, { q: '', type: '', gen: 'all', page: 0, sel: null }],
    [{ gen: '1' }, { q: '', type: '', gen: '1', page: 0, sel: null }],
    [{ gen: '5' }, { q: '', type: '', gen: '5', page: 0, sel: null }],
    [{ gen: 'all' }, { q: '', type: '', gen: 'all', page: 0, sel: null }],
    [{ gen: '9' }, { q: '', type: '', gen: 'all', page: 0, sel: null }],
    [{ gen: 'nope' }, { q: '', type: '', gen: 'all', page: 0, sel: null }],
    [{ page: '2' }, { q: '', type: '', gen: 'all', page: 1, sel: null }],
    [{ page: '1' }, { q: '', type: '', gen: 'all', page: 0, sel: null }],
    [{ page: '0' }, { q: '', type: '', gen: 'all', page: 0, sel: null }],
    [{ page: '-3' }, { q: '', type: '', gen: 'all', page: 0, sel: null }],
    [{ page: 'abc' }, { q: '', type: '', gen: 'all', page: 0, sel: null }],
    [{ page: '1.5' }, { q: '', type: '', gen: 'all', page: 0, sel: null }],
    [{ sel: '25' }, { q: '', type: '', gen: 'all', page: 0, sel: 25 }],
    [{ sel: '0' }, { q: '', type: '', gen: 'all', page: 0, sel: null }],
    [{ sel: '-1' }, { q: '', type: '', gen: 'all', page: 0, sel: null }],
    [{ sel: '1.5' }, { q: '', type: '', gen: 'all', page: 0, sel: null }],
    [{ sel: 'abc' }, { q: '', type: '', gen: 'all', page: 0, sel: null }],
    [
      { q: 'pika', type: 'electric', gen: '1', page: '2', sel: '25' },
      { q: 'pika', type: 'electric', gen: '1', page: 1, sel: 25 },
    ],
  ];

  it.each(cases)('parses %j', (input, expected) => {
    expect(parseListQuery(params(input))).toEqual(expected);
  });
});

describe('toQueryParams', () => {
  it('drops defaults so they disappear from the url', () => {
    expect(toQueryParams({ q: '  ', type: '', gen: 'all', page: 0, sel: null })).toEqual({
      q: null,
      type: null,
      gen: null,
      page: null,
      sel: null,
    });
    expect(toQueryParams({ q: '', type: '', gen: 'all', page: -1, sel: 0 })).toEqual({
      q: null,
      type: null,
      gen: null,
      page: null,
      sel: null,
    });
  });

  it('writes the public url names, with page 1-based', () => {
    expect(toQueryParams({ q: 'pika', type: 'Electric', gen: '1', page: 1, sel: 25 })).toEqual({
      q: 'pika',
      type: 'electric',
      gen: '1',
      page: 2,
      sel: 25,
    });
  });

  it('round-trips canonical queries', () => {
    const queries: ListQuery[] = [
      { q: '', type: '', gen: 'all', page: 0, sel: null },
      { q: 'pika', type: 'electric', gen: '1', page: 1, sel: 25 },
      { q: 'pika chu', type: 'grass', gen: '5', page: 3, sel: 1 },
    ];

    for (const query of queries) {
      expect(parseListQuery(materialize(query))).toEqual(query);
    }
  });

  it('round-trips after normalizing messy params', () => {
    const parsed = parseListQuery(
      params({ q: '  pika  ', type: 'Electric', gen: '9', page: 'abc', sel: '0' }),
    );

    expect(parsed).toEqual({ q: 'pika', type: 'electric', gen: 'all', page: 0, sel: null });
    expect(parseListQuery(materialize(parsed))).toEqual(parsed);
  });
});

describe('moveSelection', () => {
  const columns = 4;
  const length = 20;

  function move(
    index: number,
    command: DexCommand,
    hasPrev = false,
    hasNext = false,
  ): ReturnType<typeof moveSelection> {
    return moveSelection(index, command, columns, length, hasPrev, hasNext);
  }

  it('walks a 4 by 5 grid and stops on the vertical edges', () => {
    expect(move(0, 'right')).toEqual({ index: 1 });
    expect(move(5, 'left')).toEqual({ index: 4 });
    expect(move(5, 'up')).toEqual({ index: 1 });
    expect(move(5, 'down')).toEqual({ index: 9 });
    expect(move(15, 'down')).toEqual({ index: 19 });
    expect(move(3, 'up')).toBeNull();
    expect(move(16, 'down')).toBeNull();
    expect(move(19, 'down')).toBeNull();
  });

  it('turns the page on the horizontal edges only when a neighbor exists', () => {
    expect(move(0, 'left', true, false)).toEqual({ page: 'prev' });
    expect(move(0, 'left', false, false)).toBeNull();
    expect(move(19, 'right', false, true)).toEqual({ page: 'next' });
    expect(move(19, 'right', false, false)).toBeNull();
    expect(move(19, 'left')).toEqual({ index: 18 });
    expect(move(0, 'right', true, true)).toEqual({ index: 1 });
  });

  it('ignores A and B', () => {
    expect(move(4, 'a', true, true)).toBeNull();
    expect(move(4, 'b', true, true)).toBeNull();
    expect(moveSelection(-1, 'a', columns, length, true, true)).toBeNull();
  });

  it('selects the first item when nothing is selected', () => {
    expect(move(-1, 'right', true, true)).toEqual({ index: 0 });
    expect(move(-1, 'down')).toEqual({ index: 0 });
    expect(move(20, 'left')).toEqual({ index: 0 });
  });

  it('changes page on an empty list and treats a non-positive column count as one', () => {
    expect(moveSelection(0, 'left', columns, 0, true, false)).toEqual({ page: 'prev' });
    expect(moveSelection(0, 'right', columns, 0, false, true)).toEqual({ page: 'next' });
    expect(moveSelection(0, 'up', columns, 0, true, true)).toBeNull();
    expect(moveSelection(0, 'down', 0, 5, false, false)).toEqual({ index: 1 });
    expect(moveSelection(4, 'down', -2, 5, false, false)).toBeNull();
  });
});
