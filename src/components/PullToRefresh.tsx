import { useEffect, useRef, useState, type RefObject } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowDown, RefreshCw } from 'lucide-react';
import { PULL_THRESHOLD, pullDistance } from '../lib/refresh';

type Phase = 'idle' | 'pulling' | 'armed' | 'refreshing';

/**
 * Touch pull-to-refresh for the main scroll area. Pulling down while already
 * at the top re-fetches every query on screen. Mouse/trackpad users are not
 * affected (touch events only).
 */
export function PullToRefresh({ scrollRef }: { scrollRef: RefObject<HTMLElement | null> }) {
  const qc = useQueryClient();
  const [phase, setPhase] = useState<Phase>('idle');
  const [dist, setDist] = useState(0);
  const start = useRef<{ y: number; x: number } | null>(null);
  const phaseRef = useRef<Phase>('idle');
  phaseRef.current = phase;

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const onStart = (e: TouchEvent) => {
      if (phaseRef.current === 'refreshing' || el.scrollTop > 0 || e.touches.length !== 1) return;
      start.current = { y: e.touches[0].clientY, x: e.touches[0].clientX };
    };
    const onMove = (e: TouchEvent) => {
      if (!start.current) return;
      const dy = e.touches[0].clientY - start.current.y;
      const dx = Math.abs(e.touches[0].clientX - start.current.x);
      // Ignore sideways swipes (tables, segmented controls) and upward scrolls.
      if (dy <= 0 || dx > dy || el.scrollTop > 0) {
        if (phaseRef.current !== 'idle') {
          setPhase('idle');
          setDist(0);
        }
        if (dy <= 0 || el.scrollTop > 0) start.current = null;
        return;
      }
      if (e.cancelable) e.preventDefault(); // stop the WebView's own overscroll bounce
      const d = pullDistance(dy);
      setDist(d);
      setPhase(d >= PULL_THRESHOLD ? 'armed' : 'pulling');
    };
    const onEnd = async () => {
      if (!start.current) return;
      start.current = null;
      if (phaseRef.current !== 'armed') {
        setPhase('idle');
        setDist(0);
        return;
      }
      setPhase('refreshing');
      setDist(PULL_THRESHOLD * 0.75);
      const minSpin = new Promise((r) => setTimeout(r, 600)); // keep the spinner visible long enough to register
      try {
        await Promise.all([qc.refetchQueries({ type: 'active' }), minSpin]);
      } finally {
        setPhase('idle');
        setDist(0);
      }
    };

    el.addEventListener('touchstart', onStart, { passive: true });
    el.addEventListener('touchmove', onMove, { passive: false });
    el.addEventListener('touchend', onEnd);
    el.addEventListener('touchcancel', onEnd);
    return () => {
      el.removeEventListener('touchstart', onStart);
      el.removeEventListener('touchmove', onMove);
      el.removeEventListener('touchend', onEnd);
      el.removeEventListener('touchcancel', onEnd);
    };
  }, [qc, scrollRef]);

  if (phase === 'idle') return null;
  const progress = Math.min(1, dist / PULL_THRESHOLD);
  return (
    <div className="ptr" style={{ transform: `translate(-50%, ${dist - 44}px)`, opacity: phase === 'refreshing' ? 1 : Math.max(0.25, progress) }} role="status" aria-live="polite">
      <span className={`ptr-bubble ${phase}`}>
        {phase === 'refreshing' ? (
          <RefreshCw size={18} className="ptr-spin" />
        ) : (
          <ArrowDown size={18} style={{ transform: `rotate(${phase === 'armed' ? 180 : progress * 150}deg)` }} />
        )}
      </span>
      <span className="ptr-label">{phase === 'refreshing' ? 'Updating…' : phase === 'armed' ? 'Release to refresh' : 'Pull to refresh'}</span>
    </div>
  );
}
