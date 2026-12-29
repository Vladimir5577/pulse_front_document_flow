import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { clearUser, setTokens, userFetch } from '@/redux/auth/authSlice';
import { readPersistedTokens } from '@/redux/middleware/authStorageListener';
import { store } from '@/redux/store';
import { apiFetch } from './api';

vi.mock('@/components/Toast', () => ({ toast: { error: vi.fn() } }));

const request = vi.fn();
const { dispatch, getState } = store;
const expired = () => Response.json({}, { status: 401 });
const load = (token: string) => apiFetch('/spa/api/me', { headers: { Authorization: 'Bearer ' + token } });

function start(token: string) {
  dispatch(clearUser());
  dispatch(userFetch());
  dispatch(setTokens({ accessToken: token, refreshToken: 'refresh-' + token }));
}

beforeEach(() => {
  vi.stubGlobal('fetch', request.mockReset());
  start('A');
});

afterEach(() => {
  dispatch(clearUser());
  vi.unstubAllGlobals();
});

it('does not replay a late 401 using another session', async () => {
  const response = Promise.withResolvers<Response>();
  request.mockReturnValueOnce(response.promise).mockResolvedValueOnce(Response.json({ id: 2 }));
  const pending = load('A');
  start('B');
  response.resolve(expired());
  await expect(pending).rejects.toMatchObject({ status: 401 });
  expect(request).toHaveBeenCalledTimes(1);
});

it.each(['success', 'rejection'])('isolates a stale refresh %s from the next session', async outcome => {
  const refresh = Promise.withResolvers<Response>();
  request.mockResolvedValueOnce(expired()).mockReturnValueOnce(refresh.promise);
  const first = load('A');
  await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(2));
  start('B');
  request.mockResolvedValueOnce(expired())
    .mockResolvedValueOnce(Response.json({ token: 'B2', refresh_token: 'refresh-B2' }))
    .mockResolvedValueOnce(Response.json({ id: 2 }));
  const second = load('B');
  await Promise.resolve();
  refresh.resolve(outcome === 'success' ? Response.json({ token: 'A2', refresh_token: 'refresh-A2' }) : expired());
  const [oldResult, currentResult] = await Promise.allSettled([first, second]);
  expect(oldResult).toMatchObject({ status: 'rejected', reason: { status: 401 } });
  expect(currentResult).toMatchObject({ status: 'fulfilled', value: { id: 2 } });
  expect(getState().auth).toMatchObject({ accessToken: 'B2', isRefreshTokenInFlight: false });
  expect(readPersistedTokens()?.accessToken).toBe('B2');
  expect(request).toHaveBeenCalledTimes(5);
});

it('keeps one refresh per session and retries both requests with the renewed token', async () => {
  const sessionId = getState().auth.sessionId;
  request.mockResolvedValueOnce(expired()).mockResolvedValueOnce(expired())
    .mockResolvedValueOnce(Response.json({ token: 'A2', refresh_token: 'refresh-A2' }))
    .mockResolvedValueOnce(Response.json({ id: 1 })).mockResolvedValueOnce(Response.json({ id: 1 }));
  expect(await Promise.all([load('A'), load('A')])).toEqual([{ id: 1 }, { id: 1 }]);
  expect(request).toHaveBeenCalledTimes(5);
  expect(getState().auth).toMatchObject({ sessionId, accessToken: 'A2' });
  expect(request.mock.calls.slice(-2).map(([, init]) => init.headers.Authorization)).toEqual(['Bearer A2', 'Bearer A2']);
});

it('clears the current session on rejected refresh', async () => {
  request.mockResolvedValueOnce(expired()).mockResolvedValueOnce(expired());
  await expect(load('A')).rejects.toMatchObject({ status: 401 });
  expect(getState().auth.sessionId).toBeNull();
  expect(readPersistedTokens()).toBeNull();
});

function persist(token: string) {
  localStorage.setItem('accessToken', JSON.stringify(token));
  localStorage.setItem('refreshToken', JSON.stringify('refresh-' + token));
}

function jwt(id: number, nonce: number) {
  return 'header.' + btoa(JSON.stringify({ id, nonce })).replace(/=+$/, '') + '.signature';
}

it.each([[jwt(1, 1), jwt(2, 2)], ['A', 'B']])('never repeats a mutation with a foreign or unknown persisted identity', async (first, next) => {
  start(first);
  const response = Promise.withResolvers<Response>();
  request.mockReturnValueOnce(response.promise).mockResolvedValueOnce(Response.json({ id: 2 }));
  const pending = apiFetch('/spa/api/purchase/approve', { method: 'POST', headers: { Authorization: 'Bearer ' + first } });
  persist(next);
  response.resolve(expired());
  await expect(pending).rejects.toMatchObject({ status: 401 });
  expect(request).toHaveBeenCalledTimes(1);
  expect(getState().auth.accessToken).toBe(first);
  expect(readPersistedTokens()?.accessToken).toBe(next);
});

it.each(['success', 'rejection'])('preserves newer storage on a late refresh %s before storage events arrive', async outcome => {
  const refresh = Promise.withResolvers<Response>();
  request.mockResolvedValueOnce(expired()).mockReturnValueOnce(refresh.promise)
    .mockResolvedValueOnce(Response.json({ id: 2 }));
  const pending = load('A');
  await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(2));
  persist('B');
  refresh.resolve(outcome === 'success' ? Response.json({ token: 'A2', refresh_token: 'refresh-A2' }) : expired());
  await expect(pending).rejects.toMatchObject({ status: 401 });
  expect(readPersistedTokens()?.accessToken).toBe('B');
  expect(request).toHaveBeenCalledTimes(2);
});

it('adopts renewal by another tab when the JWT subject matches', async () => {
  const first = jwt(1, 1);
  const next = jwt(1, 2);
  start(first);
  const sessionId = getState().auth.sessionId;
  request.mockResolvedValueOnce(expired()).mockResolvedValueOnce(Response.json({ id: 1 }));
  persist(next);
  await expect(load(first)).resolves.toEqual({ id: 1 });
  expect(getState().auth).toMatchObject({ sessionId, accessToken: next });
  expect(request).toHaveBeenCalledTimes(2);
});

it.each(['401', 'before lock', 'during refresh', 'after lock'])('does not revive a signed-out tab at %s', async stage => {
  const approval = Promise.withResolvers<Response>();
  const refresh = Promise.withResolvers<Response>();
  const enter = Promise.withResolvers<void>();
  const locked = Promise.withResolvers<void>();
  vi.stubGlobal('navigator', {
    locks: {
      async request(_name: string, run: () => Promise<string>) {
        locked.resolve();
        await enter.promise;
        const result = await run();
        if (stage === 'after lock') localStorage.clear();
        return result;
      },
    },
  });
  request.mockReturnValueOnce(approval.promise).mockReturnValueOnce(refresh.promise)
    .mockResolvedValueOnce(Response.json({ id: 1 }));
  const pending = apiFetch('/spa/api/purchase/approve', { method: 'POST', headers: { Authorization: 'Bearer A' } });
  if (stage === '401') localStorage.clear();
  approval.resolve(expired());
  await locked.promise;
  if (stage === 'before lock') localStorage.clear();
  enter.resolve();
  if (stage === 'during refresh') {
    await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(2));
    localStorage.clear();
  }
  refresh.resolve(Response.json({ token: 'A2', refresh_token: 'refresh-A2' }));
  await expect(pending).rejects.toMatchObject({ status: 401 });
  expect(readPersistedTokens()).toBeNull();
  expect(request).toHaveBeenCalledTimes(stage === '401' || stage === 'before lock' ? 1 : 2);
});

it('allows renewal of an in-memory login when token persistence is denied', async () => {
  vi.stubGlobal('localStorage', {
    getItem: () => null,
    setItem: () => { throw new DOMException('denied', 'QuotaExceededError'); },
    removeItem: () => {},
  });
  start('A');
  request.mockResolvedValueOnce(expired()).mockResolvedValueOnce(Response.json({ token: 'A2', refresh_token: 'refresh-A2' }))
    .mockResolvedValueOnce(Response.json({ id: 1 }));
  await expect(load('A')).resolves.toEqual({ id: 1 });
  expect(getState().auth.accessToken).toBe('A2');
  expect(request).toHaveBeenCalledTimes(3);
});
