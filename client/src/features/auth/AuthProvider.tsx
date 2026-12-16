import { useCallback, useMemo, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { api } from '../../lib/api';
import type { ApiSuccess, User } from '../../types';
import { AuthContext } from './auth-context';

const ME_KEY = ['auth', 'me'];

async function fetchMe(): Promise<User | null> {
  try {
    const res = await api.get<ApiSuccess<{ user: User }>>('/auth/me');
    return res.data.data.user;
  } catch (err) {
    if (isAxiosError(err) && (err.response?.status === 401 || err.response?.status === 403)) {
      return null;
    }
    throw err;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();

  const { data: user, isLoading } = useQuery({
    queryKey: ME_KEY,
    queryFn: fetchMe,
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await api.post<ApiSuccess<{ user: User }>>('/auth/login', { email, password });
      queryClient.setQueryData(ME_KEY, res.data.data.user);
    },
    [queryClient],
  );

  const logout = useCallback(async () => {
    await api.post('/auth/logout');
    queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== 'auth' });
    queryClient.setQueryData(ME_KEY, null);
  }, [queryClient]);

  const value = useMemo(
    () => ({ user: user ?? null, isLoading, login, logout }),
    [user, isLoading, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
