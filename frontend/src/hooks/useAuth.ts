import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/services/api';

export function useAuth() {
  const queryClient = useQueryClient();

  const sessionQuery = useQuery({
    queryKey: ['session'],
    queryFn: () => api.getSession(false),
    staleTime: 60_000,
    retry: 1,
  });

  const refreshConnectionMutation = useMutation({
    mutationFn: () => api.getSession(true),
    onSuccess: (data) => {
      queryClient.setQueryData(['session'], data);
      queryClient.invalidateQueries({ queryKey: ['files'] });
      queryClient.invalidateQueries({ queryKey: ['storage'] });
    },
  });

  const logoutMutation = useMutation({
    mutationFn: () => api.logout(),
    onSuccess: () => {
      queryClient.setQueryData(['session'], {
        authenticated: false,
        configured: sessionQuery.data?.configured ?? true,
        user: null,
      });
      queryClient.removeQueries({ queryKey: ['files'] });
      queryClient.removeQueries({ queryKey: ['storage'] });
    },
  });

  return {
    session: sessionQuery.data,
    user: sessionQuery.data?.user ?? null,
    isAuthenticated: Boolean(sessionQuery.data?.authenticated),
    isConfigured: sessionQuery.data?.configured ?? true,
    isLoading: sessionQuery.isLoading,
    refetchSession: sessionQuery.refetch,
    refreshConnection: refreshConnectionMutation.mutateAsync,
    isRefreshingConnection: refreshConnectionMutation.isPending,
    logout: logoutMutation.mutateAsync,
    isLoggingOut: logoutMutation.isPending,
  };
}
