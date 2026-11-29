import { useAuth0 } from '@auth0/auth0-react';
import { useCallback, useEffect, useState } from 'react';
import { config } from './config';

export type Me = {
  id: number;
  email: string | null;
  displayName: string | null;
  role: 'Player' | 'Admin';
  linkStatus: 'None' | 'Pending' | 'Approved';
  playerId: number | null;
  playerName: string | null;
};

export type PlayerSummary = { id: number; name: string };

export function useApi() {
  const { getAccessTokenSilently } = useAuth0();
  return useCallback(
    async <T,>(path: string, init?: RequestInit): Promise<T> => {
      const token = await getAccessTokenSilently();
      const res = await fetch(config.apiUrl + path, {
        ...init,
        headers: { ...init?.headers, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      });
      if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
      return (await res.json()) as T;
    },
    [getAccessTokenSilently],
  );
}

/** Small fetch-on-mount helper until a data library is needed. */
export function useApiGet<T>(path: string) {
  const api = useApi();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    api<T>(path)
      .then((d) => alive && setData(d))
      .catch((e: Error) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, [api, path]);
  return { data, error, loading: data === null && error === null };
}
