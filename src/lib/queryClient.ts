import { QueryClient } from '@tanstack/react-query';
import { StallError } from '../api/http';

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60_000,
        gcTime: 30 * 60_000,
        // A stall has already been retried, with long waits: show it instead of starting over.
        retry: (count, e) => !(e instanceof StallError) && count < 2,
        // Coming back to the app (resume / restore) re-fetches anything older than staleTime.
        refetchOnWindowFocus: true,
      },
    },
  });
}

export const queryClient = createQueryClient();
