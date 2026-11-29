import { useCallback, useSyncExternalStore } from 'react';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { RefreshCw, WifiOff } from 'lucide-react';

/** Queries on this screen still showing earlier data because their last refresh failed. */
export const staleQueries = (qc: QueryClient) =>
  qc.getQueryCache().findAll({ type: 'active', predicate: (q) => q.state.status === 'error' && q.state.data !== undefined });

export function StaleNotice() {
  const qc = useQueryClient();
  const subscribe = useCallback((cb: () => void) => qc.getQueryCache().subscribe(cb), [qc]);
  const stale = useSyncExternalStore(subscribe, () => staleQueries(qc).length > 0);
  if (!stale) return null;
  return (
    <div className="notices">
      <div className="notice" role="status">
        <WifiOff size={16} />
        <span className="grow-text">Couldn't refresh. Scores and stats shown may be out of date.</span>
        <button className="btn sm" onClick={() => staleQueries(qc).forEach((q) => void q.fetch().catch(() => {}))}>
          <RefreshCw size={14} /> Retry
        </button>
      </div>
    </div>
  );
}
