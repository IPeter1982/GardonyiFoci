import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { useAuth } from './auth';
import { config } from './config';

// ---- types (mirror api/src/FociKassza.Api/Endpoints/Dtos.cs)

export type Method = 'Cash' | 'Revolut';
export type PayStatus = 'Free' | 'Paid' | 'Partial' | 'Unpaid';

export type Me = {
  id: number;
  email: string | null;
  displayName: string | null;
  role: 'Player' | 'Admin';
  linkStatus: 'None' | 'Pending' | 'Approved';
  playerId: number | null;
  playerName: string | null;
};

export type PlayerSummary = { id: number; name: string; taken: boolean };
export type Season = { id: number; name: string; baseFee: number };

export type Totals = {
  expected: number;
  paid: number;
  diff: number;
  paidCount: number;
  dueCount: number;
  headcount: number;
  cash: number;
  revolut: number;
  cashCount: number;
  revolutCount: number;
  settled: boolean;
};

export type SessionListItem = {
  id: number;
  date: string;
  startTime: string;
  endTime: string;
  fee: number;
  isSpecial: boolean;
  specialReason: string;
  played: boolean;
  totals: Totals;
};

export type SessionsResponse = { season: Season; today: string; sessions: SessionListItem[] };

export type AttendanceRow = {
  playerId: number;
  name: string;
  paidAmount: number | null;
  method: Method | null;
  customFee: number | null;
  expected: number;
  status: PayStatus;
  note: string;
};

export type SessionDetail = Omit<SessionListItem, 'fee'> & {
  baseFee: number;
  fee: number;
  feeOverride: number | null;
  attendance: AttendanceRow[];
};

export type AttendanceInput = { paidAmount: number | null; method: Method | null; customFee: number | null; note: string };
export type SnapshotRow = AttendanceInput & { playerId: number };
export type BulkChange = { changed: number; previous: SnapshotRow[]; session: SessionDetail };

export type Summary = {
  season: Season;
  sessionCount: number;
  averageHeadcount: number;
  totals: Totals;
  sessions: { sessionId: number; date: string; isSpecial: boolean; totals: Totals }[];
  debtors: { playerId: number; name: string; owed: number; dates: string[] }[];
};

export type PlayerTable = {
  columns: { sessionId: number; date: string }[];
  rows: {
    playerId: number;
    name: string;
    attended: number;
    owed: number;
    cells: { sessionId: number; status: PayStatus | 'Absent'; method: Method | null }[];
  }[];
};

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

// ---- fetch

export function useApi() {
  const { authHeaders } = useAuth();
  return useCallback(
    async <T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> => {
      const res = await fetch(config.apiUrl + path, {
        method: init?.method ?? 'GET',
        headers: { ...(await authHeaders()), ...(init?.body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
        body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
      });
      if (!res.ok) {
        let msg = res.statusText;
        try {
          const p = await res.json();
          msg = p.detail ?? Object.values(p.errors ?? {}).flat().join(' ') ?? p.title ?? msg;
        } catch {
          /* not JSON */
        }
        throw new ApiError(res.status, msg || `HTTP ${res.status}`);
      }
      return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
    },
    [authHeaders],
  );
}

// ---- queries

export const keys = {
  me: ['me'] as const,
  players: ['players'] as const,
  sessions: ['sessions'] as const,
  session: (id: number) => ['session', id] as const,
  summary: ['summary'] as const,
  table: ['table'] as const,
};

export const useMe = () => {
  const api = useApi();
  return useQuery({ queryKey: keys.me, queryFn: () => api<Me>('/api/me') });
};

export const usePlayers = () => {
  const api = useApi();
  return useQuery({ queryKey: keys.players, queryFn: () => api<PlayerSummary[]>('/api/players') });
};

export const useSessions = () => {
  const api = useApi();
  return useQuery({ queryKey: keys.sessions, queryFn: () => api<SessionsResponse>('/api/sessions') });
};

export const useSession = (id: number) => {
  const api = useApi();
  return useQuery({ queryKey: keys.session(id), queryFn: () => api<SessionDetail>(`/api/sessions/${id}`) });
};

export const useSummary = () => {
  const api = useApi();
  return useQuery({ queryKey: keys.summary, queryFn: () => api<Summary>('/api/summary') });
};

export const usePlayerTable = () => {
  const api = useApi();
  return useQuery({ queryKey: keys.table, queryFn: () => api<PlayerTable>('/api/players/table') });
};

// ---- mutations

/** After any money change, the session itself is updated from the response and the reports are refetched. */
function useSessionMutation<V, R>(fn: (api: ReturnType<typeof useApi>, v: V) => Promise<R>, pick: (r: R) => SessionDetail | null) {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: V) => fn(api, v),
    onSuccess: (r) => {
      const s = pick(r);
      if (s) qc.setQueryData(keys.session(s.id), s);
      void qc.invalidateQueries({ queryKey: keys.sessions });
      void qc.invalidateQueries({ queryKey: keys.summary });
      void qc.invalidateQueries({ queryKey: keys.table });
      void qc.invalidateQueries({ queryKey: keys.players }); // an import can add players
    },
  });
}

export const useUpdateAttendance = (sessionId: number) =>
  useSessionMutation(
    (api, v: { playerId: number } & AttendanceInput) =>
      api<SessionDetail>(`/api/sessions/${sessionId}/attendance/${v.playerId}`, { method: 'PUT', body: v }),
    (r) => r,
  );

export const useRemoveAttendance = (sessionId: number) =>
  useSessionMutation(
    (api, playerId: number) => api<BulkChange>(`/api/sessions/${sessionId}/attendance/${playerId}`, { method: 'DELETE' }),
    (r) => r.session,
  );

export const useReplaceAttendance = (sessionId: number) =>
  useSessionMutation(
    (api, rows: SnapshotRow[]) => api<SessionDetail>(`/api/sessions/${sessionId}/attendance`, { method: 'PUT', body: { rows } }),
    (r) => r,
  );

export const useAddAttendees = (sessionId: number) =>
  useSessionMutation(
    (api, playerIds: number[]) => api<SessionDetail>(`/api/sessions/${sessionId}/attendance`, { method: 'POST', body: { playerIds } }),
    (r) => r,
  );

export const useMarkAllPaid = (sessionId: number) =>
  useSessionMutation(
    (api) => api<BulkChange>(`/api/sessions/${sessionId}/mark-all-paid`, { method: 'POST' }),
    (r) => r.session,
  );

export const useUpdateSession = (sessionId: number) =>
  useSessionMutation(
    (api, v: { date: string; startTime: string; endTime: string; feeOverride: number | null; specialReason: string }) =>
      api<SessionDetail>(`/api/sessions/${sessionId}`, { method: 'PUT', body: v }),
    (r) => r,
  );

export const useCreateSession = () =>
  useSessionMutation(
    (api, v: { date: string; startTime?: string; endTime?: string }) => api<SessionDetail>('/api/sessions', { method: 'POST', body: v }),
    (r) => r,
  );

export const useDeleteSession = () =>
  useSessionMutation(
    (api, id: number) => api<void>(`/api/sessions/${id}`, { method: 'DELETE' }),
    () => null,
  );

export const useUpdateSeason = () => {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { name: string; baseFee: number }) => api<Season>('/api/season', { method: 'PUT', body: v }),
    onSuccess: () => void qc.invalidateQueries(),
  });
};

/** The attendance fields of a row, ready to send back. */
export const inputOf = (r: AttendanceRow): AttendanceInput => ({
  paidAmount: r.paidAmount,
  method: r.method,
  customFee: r.customFee,
  note: r.note,
});

// ---- Facebook list import

export type ImportPreviewRow = {
  fbName: string;
  kind: 'Match' | 'Fuzzy' | 'New';
  playerId: number | null;
  playerName: string | null;
  alreadyIn: boolean;
};
export type ImportPreview = { rows: ImportPreviewRow[]; skipped: number };
export type ImportResult = { added: number; newPlayers: number; session: SessionDetail };

export const useImportPreview = (sessionId: number, text: string) => {
  const api = useApi();
  return useQuery({
    queryKey: ['import', sessionId, text],
    queryFn: () => api<ImportPreview>(`/api/sessions/${sessionId}/import/preview`, { method: 'POST', body: { text } }),
    enabled: text.trim().length > 0,
    placeholderData: (prev) => prev,
    staleTime: 60_000,
  });
};

export const useImport = (sessionId: number) =>
  useSessionMutation(
    (api, rows: { fbName: string; playerId: number | null }[]) =>
      api<ImportResult>(`/api/sessions/${sessionId}/import`, { method: 'POST', body: { rows } }),
    (r) => r.session,
  );

// ---- accounts and roster (phase 5)

export type AdminUser = {
  id: number;
  email: string | null;
  displayName: string | null;
  role: 'Player' | 'Admin';
  linkStatus: Me['linkStatus'];
  playerId: number | null;
  playerName: string | null;
  createdAt: string;
  lastSeenAt: string;
};
export type AdminPlayer = { id: number; name: string; isActive: boolean; aliases: string[]; linkedEmail: string | null };

export const keysAdmin = { users: ['admin', 'users'] as const, players: ['admin', 'players'] as const };

export const useAdminUsers = (enabled = true) => {
  const api = useApi();
  return useQuery({ queryKey: keysAdmin.users, queryFn: () => api<AdminUser[]>('/api/admin/users'), enabled });
};

export const useAdminPlayers = () => {
  const api = useApi();
  return useQuery({ queryKey: keysAdmin.players, queryFn: () => api<AdminPlayer[]>('/api/admin/players') });
};

/** Generic mutation that refreshes everything afterwards (account and roster changes are rare). */
function useRefreshingMutation<V, R>(fn: (api: ReturnType<typeof useApi>, v: V) => Promise<R>) {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({ mutationFn: (v: V) => fn(api, v), onSuccess: () => void qc.invalidateQueries() });
}

export const useLinkMe = () =>
  useRefreshingMutation((api, playerId: number) => api<Me>('/api/me/link', { method: 'POST', body: { playerId } }));
export const useUnlinkMe = () => useRefreshingMutation((api) => api<Me>('/api/me/link', { method: 'DELETE' }));

export const useApproveUser = () =>
  useRefreshingMutation((api, id: number) => api<AdminUser>(`/api/admin/users/${id}/approve`, { method: 'POST' }));
export const useUnlinkUser = () =>
  useRefreshingMutation((api, id: number) => api<AdminUser>(`/api/admin/users/${id}/unlink`, { method: 'POST' }));
export const useSetUserPlayer = () =>
  useRefreshingMutation((api, v: { id: number; playerId: number | null }) =>
    api<AdminUser>(`/api/admin/users/${v.id}/player`, { method: 'PUT', body: { playerId: v.playerId } }));
export const useSetUserRole = () =>
  useRefreshingMutation((api, v: { id: number; role: AdminUser['role'] }) =>
    api<AdminUser>(`/api/admin/users/${v.id}/role`, { method: 'PUT', body: { role: v.role } }));

export const useAddPlayer = () =>
  useRefreshingMutation((api, name: string) => api<AdminPlayer>('/api/admin/players', { method: 'POST', body: { name } }));
export const useUpdatePlayer = () =>
  useRefreshingMutation((api, v: { id: number; name: string; isActive: boolean }) =>
    api<AdminPlayer>(`/api/admin/players/${v.id}`, { method: 'PUT', body: { name: v.name, isActive: v.isActive } }));
