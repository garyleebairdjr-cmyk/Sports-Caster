import { afterEach, describe, expect, it, vi } from 'vitest';
import { QueryObserver, focusManager } from '@tanstack/react-query';
import { PULL_MAX, PULL_THRESHOLD, pullDistance, setupResumeRefresh } from '../src/lib/refresh';
import { createQueryClient } from '../src/lib/queryClient';

describe('pullDistance', () => {
  it('ignores upward and zero movement', () => {
    expect(pullDistance(-50)).toBe(0);
    expect(pullDistance(0)).toBe(0);
  });
  it('needs a deliberate pull (~120px) to arm', () => {
    expect(pullDistance(100)).toBeLessThan(PULL_THRESHOLD);
    expect(pullDistance(120)).toBeGreaterThanOrEqual(PULL_THRESHOLD);
  });
  it('is smooth and never exceeds the maximum', () => {
    let prev = 0;
    for (let dy = 1; dy <= 2000; dy += 7) {
      const d = pullDistance(dy);
      expect(d).toBeGreaterThanOrEqual(prev);
      expect(d).toBeLessThanOrEqual(PULL_MAX);
      prev = d;
    }
  });
});

describe('setupResumeRefresh', () => {
  afterEach(() => vi.useRealTimers());

  it('re-fetches stale active queries when the window regains focus, throttled', () => {
    vi.useFakeTimers();
    const qc = { refetchQueries: vi.fn().mockResolvedValue(undefined) };
    const stop = setupResumeRefresh(qc as never, window, 3000);
    window.dispatchEvent(new Event('focus'));
    window.dispatchEvent(new Event('focus')); // resume often fires twice
    expect(qc.refetchQueries).toHaveBeenCalledTimes(1);
    expect(qc.refetchQueries).toHaveBeenCalledWith({ type: 'active', stale: true });
    vi.advanceTimersByTime(3100);
    window.dispatchEvent(new Event('focus'));
    expect(qc.refetchQueries).toHaveBeenCalledTimes(2);
    stop();
    vi.advanceTimersByTime(3100);
    window.dispatchEvent(new Event('focus'));
    expect(qc.refetchQueries).toHaveBeenCalledTimes(2);
  });
});

describe('query client: refresh on resume', () => {
  it('re-fetches stale data when the app returns to the foreground', async () => {
    const qc = createQueryClient();
    qc.mount(); // QueryClientProvider does this in the app: subscribes to focus/online events
    let calls = 0;
    // The app's real defaults (refetchOnWindowFocus etc.), with data already stale
    const obs = new QueryObserver(qc, qc.defaultQueryOptions({ queryKey: ['scores'], queryFn: async () => ++calls, staleTime: 0 }));
    const unsub = obs.subscribe(() => {});
    await vi.waitFor(() => expect(calls).toBe(1));
    focusManager.setFocused(false); // app backgrounded
    focusManager.setFocused(true); // app resumed
    await vi.waitFor(() => expect(calls).toBe(2));
    unsub();
    qc.unmount();
    focusManager.setFocused(undefined);
  });

  it('does not re-fetch data that is still fresh', async () => {
    const qc = createQueryClient(); // default staleTime 60s
    qc.mount();
    let calls = 0;
    const obs = new QueryObserver(qc, qc.defaultQueryOptions({ queryKey: ['standings'], queryFn: async () => ++calls }));
    const unsub = obs.subscribe(() => {});
    await vi.waitFor(() => expect(calls).toBe(1));
    focusManager.setFocused(false);
    focusManager.setFocused(true);
    await new Promise((r) => setTimeout(r, 50));
    expect(calls).toBe(1);
    unsub();
    qc.unmount();
    focusManager.setFocused(undefined);
  });
});
