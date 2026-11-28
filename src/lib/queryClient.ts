import { QueryClient } from '@tanstack/react-query';

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60_000,
        gcTime: 30 * 60_000,
        retry: 2,
        // Coming back to the app (resume / restore) re-fetches anything older than staleTime.
        refetchOnWindowFocus: true,
      },
    },
  });
}

export const queryClient = createQueryClient();
