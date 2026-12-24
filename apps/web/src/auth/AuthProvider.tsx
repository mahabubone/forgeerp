import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { ApiError, api } from '../api/client';
import { authKeys, organizationKeys, roleKeys } from '../api/keys';
import type { AuthMe, OkResponse } from '../api/types';
import { hasPermission as checkPermission } from './permissions';

interface LoginCredentials {
  email: string;
  password: string;
  mfaCode?: string;
}

interface AuthContextValue {
  me: AuthMe | null | undefined;
  isLoading: boolean;
  isAuthenticated: boolean;
  error: Error | null;
  permissions: string[];
  hasPermission: (required: string | readonly string[]) => boolean;
  login: (credentials: LoginCredentials) => Promise<void>;
  logout: () => Promise<void>;
  activateOrganization: (organizationId: string) => Promise<void>;
  refetchMe: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();

  const meQuery = useQuery<AuthMe | null>({
    queryKey: authKeys.me,
    queryFn: async () => {
      try {
        return await api.get<AuthMe>('/auth/me');
      } catch (error) {
        // An expired or missing session is a normal unauthenticated state.
        if (error instanceof ApiError && error.status === 401) return null;
        throw error;
      }
    },
    retry: false,
    staleTime: 30_000,
  });

  const loginMutation = useMutation({
    mutationFn: (credentials: LoginCredentials) =>
      api.post<OkResponse>('/auth/login', credentials),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: authKeys.me });
      await queryClient.invalidateQueries();
    },
  });

  const logoutMutation = useMutation({
    mutationFn: () => api.post<OkResponse>('/auth/logout'),
    onSuccess: () => {
      queryClient.setQueryData<AuthMe | null>(authKeys.me, null);
      queryClient.removeQueries({ queryKey: organizationKeys.all });
      queryClient.removeQueries({ queryKey: roleKeys.all });
    },
  });

  const activateMutation = useMutation({
    mutationFn: (organizationId: string) =>
      api.post<OkResponse>(`/organizations/${encodeURIComponent(organizationId)}/activate`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: authKeys.me });
      await queryClient.invalidateQueries({ queryKey: organizationKeys.all });
      await queryClient.invalidateQueries({ queryKey: roleKeys.all });
    },
  });

  const permissions = meQuery.data?.permissions ?? [];
  const value = useMemo<AuthContextValue>(
    () => ({
      me: meQuery.data,
      isLoading: meQuery.isPending,
      isAuthenticated: meQuery.data != null,
      error: meQuery.error,
      permissions,
      hasPermission: (required) => checkPermission(permissions, required),
      login: async (credentials) => {
        await loginMutation.mutateAsync(credentials);
      },
      logout: async () => {
        // Clear the cached identity before navigation so public auth screens
        // never observe a stale authenticated state.
        queryClient.setQueryData<AuthMe | null>(authKeys.me, null);
        await logoutMutation.mutateAsync();
      },
      activateOrganization: async (organizationId) => {
        await activateMutation.mutateAsync(organizationId);
      },
      refetchMe: () => {
        void meQuery.refetch();
      },
    }),
    [meQuery, permissions, loginMutation, logoutMutation, activateMutation],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
