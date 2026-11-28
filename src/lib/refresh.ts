import type { QueryClient } from '@tanstack/react-query';

/**
 * Refresh data when the user comes back to the app.
 *
 * React Query's `refetchOnWindowFocus` already handles `visibilitychange`
 * (Android/iOS resume, restoring a minimised window) and keeps live-score
 * polling paused only while the app is truly hidden. Switching back to a
 * desktop window that stayed visible behind another one fires no visibility
 * event, so window `focus` also re-fetches stale queries, throttled so a
 * resume that fires both events only refreshes once.
 */
export function setupResumeRefresh(qc: QueryClient, win: Window = window, minGapMs = 3000) {
  let last = 0;
  const onFocus = () => {
    const now = Date.now();
    if (now - last < minGapMs) return;
    last = now;
    void qc.refetchQueries({ type: 'active', stale: true });
  };
  win.addEventListener('focus', onFocus);
  return () => win.removeEventListener('focus', onFocus);
}

/** Indicator travel (px) at which releasing triggers a refresh. */
export const PULL_THRESHOLD = 72;
/** Maximum indicator travel. */
export const PULL_MAX = 112;
const RATIO = 0.6;

/**
 * Finger travel → indicator travel. Moves at 60% of the finger (so ~120px of
 * deliberate pulling arms it), then resists increasingly up to PULL_MAX.
 */
export function pullDistance(dy: number): number {
  if (dy <= 0) return 0;
  const d = dy * RATIO;
  if (d <= PULL_THRESHOLD) return d;
  const extra = d - PULL_THRESHOLD;
  const room = PULL_MAX - PULL_THRESHOLD;
  return PULL_THRESHOLD + room * (1 - Math.exp(-extra / room));
}
