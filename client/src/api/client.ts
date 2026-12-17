import type { Decision, Flag, FlagRules, HistoryEntry, PublicDecision, Session } from './types';

export class RequestError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly fields: { field: string; message: string }[] = [],
  ) {
    super(message);
  }
}

const SESSION_KEY = 'rolloutlab.session';

export function readSession(): Session | null {
  const saved = sessionStorage.getItem(SESSION_KEY);
  return saved ? (JSON.parse(saved) as Session) : null;
}

export function writeSession(session: Session | null) {
  if (session) sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  else sessionStorage.removeItem(SESSION_KEY);
}

let onSessionExpired = () => {};
export const setSessionExpiredHandler = (handler: () => void) => {
  onSessionExpired = handler;
};

async function request<T>(
  method: string, path: string, body?: unknown, signal?: AbortSignal, access: 'session' | 'public' = 'session',
): Promise<T> {
  const token = access === 'session' ? readSession()?.token : undefined;
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      signal,
      headers: {
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (err) {
    if (signal?.aborted) throw err;
    throw new RequestError(0, 'Cannot reach the server. Check your connection and try again');
  }

  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);
  if (response.ok && data !== null) return data as T;

  // A 401 while signed in means the token expired. During sign-in it means a wrong password.
  // The token check stops a late reply from an old session ending a new one.
  if (response.status === 401 && token && token === readSession()?.token) onSessionExpired();
  throw new RequestError(response.status, data?.error?.message ?? 'Something went wrong', data?.error?.fields);
}

export type FlagChanges = Partial<Omit<Flag, 'key' | 'version' | 'updatedAt'>>;

const flagPath = (key: string) => `/flags/${encodeURIComponent(key)}`;

export const api = {
  evaluateCheckout: (userId: string, signal: AbortSignal) =>
    request<PublicDecision>('POST', '/evaluate', { flagKey: 'new-checkout', userId }, signal, 'public'),
  login: (email: string, password: string) => request<Session>('POST', '/auth/login', { email, password }),
  listFlags: () => request<Flag[]>('GET', '/flags'),
  getFlag: (key: string) => request<Flag>('GET', flagPath(key)),
  getFlagHistory: (key: string, signal?: AbortSignal) =>
    request<HistoryEntry[]>('GET', `${flagPath(key)}/history`, undefined, signal),
  createFlag: (input: { key: string; name: string; description: string }) => request<Flag>('POST', '/flags', input),
  updateFlag: (key: string, version: number, changes: FlagChanges) =>
    request<Flag>('PATCH', flagPath(key), { version, ...changes }),
  deleteFlag: (key: string, version: number) => request<void>('DELETE', `${flagPath(key)}?version=${version}`),
  simulate: (flag: FlagRules, userIds: string[], signal?: AbortSignal) =>
    request<Decision[]>('POST', '/simulate', { flag, userIds }, signal),
};
