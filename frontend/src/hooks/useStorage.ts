import { useQuery } from '@tanstack/react-query';
import { api } from '@/services/api';

export function useStorage(enabled = true) {
  return useQuery({
    queryKey: ['storage'],
    queryFn: () => api.getStorage(),
    enabled,
    staleTime: 30_000,
  });
}
