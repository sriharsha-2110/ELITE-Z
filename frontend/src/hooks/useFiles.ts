import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/services/api';
import type { FileCategory, SortOption } from '@/types';

export interface UseFilesOptions {
  category?: FileCategory;
  search?: string;
  sort?: SortOption;
  pageSize?: number;
  pageToken?: string | null;
  enabled?: boolean;
}

export function useFiles(options: UseFilesOptions = {}) {
  const {
    category = 'all',
    search = '',
    sort = 'newest',
    pageSize = 60,
    pageToken = null,
    enabled = true,
  } = options;

  return useQuery({
    queryKey: ['files', { category, search: search.trim(), sort, pageSize, pageToken }],
    queryFn: () =>
      api.listFiles({
        category,
        search,
        sort,
        pageSize,
        pageToken,
      }),
    enabled,
    staleTime: 20_000,
  });
}

export function useDeleteFiles() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (ids: string[]) => {
      const results = await Promise.allSettled(ids.map((id) => api.deleteFile(id)));
      const succeeded: string[] = [];
      const failed: Array<{ id: string; error: string }> = [];

      results.forEach((result, idx) => {
        if (result.status === 'fulfilled') {
          succeeded.push(ids[idx]);
        } else {
          failed.push({
            id: ids[idx],
            error:
              result.reason instanceof Error ? result.reason.message : 'Delete failed',
          });
        }
      });

      return { succeeded, failed };
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['files'] });
      queryClient.invalidateQueries({ queryKey: ['storage'] });
    },
  });
}
