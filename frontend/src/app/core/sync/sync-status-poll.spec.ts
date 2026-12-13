import { TestBed } from '@angular/core/testing';
import { SYNC_POLL_INTERVAL_MS, SYNC_STATUS_POLL } from './sync-status-poll';

describe('SYNC_STATUS_POLL', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('ticks every 2 seconds', () => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({});
    const ticks = TestBed.inject(SYNC_STATUS_POLL);
    const seen: number[] = [];
    const subscription = ticks.subscribe((value) => seen.push(value));

    vi.advanceTimersByTime(SYNC_POLL_INTERVAL_MS - 1);
    expect(seen).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(seen).toEqual([0]);
    vi.advanceTimersByTime(SYNC_POLL_INTERVAL_MS);
    expect(seen).toEqual([0, 1]);

    subscription.unsubscribe();
  });
});
