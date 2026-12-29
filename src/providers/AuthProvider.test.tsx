import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Provider } from 'react-redux';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { clearUser, setTokens } from '@/redux/auth/authSlice';
import { login } from '@/redux/auth/authThunk';
import { readPersistedTokens } from '@/redux/middleware/authStorageListener';
import { store } from '@/redux/store';
import { AuthProvider } from './AuthProvider';

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/lib/api', () => ({ apiFetch: request }));
vi.mock('next/navigation', () => ({ usePathname: () => window.location.pathname }));
vi.mock('@heroui/react', () => ({ Spinner: () => 'loading' }));
vi.mock('@/features/Auth', () => ({ default: () => 'login' }));
vi.mock('@/features/Auth/ConnectionError', () => ({ default: () => 'error' }));

const { dispatch, getState } = store;
let root: Root;
let container: HTMLDivElement;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  request.mockReset();
  dispatch(clearUser());
  container = document.createElement('div');
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  dispatch(clearUser());
  vi.unstubAllGlobals();
});

async function visit(path: string) {
  window.history.replaceState(null, '', path);
  await act(async () => {
    root.render(<Provider store={store}><AuthProvider>content</AuthProvider></Provider>);
  });
}

function writeTokens(token: string) {
  localStorage.setItem('accessToken', JSON.stringify(token));
  localStorage.setItem('refreshToken', JSON.stringify('refresh-' + token));
}

function storage(key: string, newValue: string | null) {
  window.dispatchEvent(new StorageEvent('storage', { key, newValue }));
}

it('waits for the new menu after a queued logout and login in another tab', async () => {
  const first = Promise.withResolvers<{ id: number }>();
  const second = Promise.withResolvers<{ id: number }>();
  const menu = Promise.withResolvers<never[]>();
  request.mockReturnValueOnce(first.promise).mockResolvedValueOnce([])
    .mockReturnValueOnce(second.promise).mockReturnValueOnce(menu.promise);
  writeTokens('A');
  await visit('/projects/1');
  const previous = getState().auth.sessionId;
  writeTokens('B');
  await act(async () => storage('accessToken', null));
  await act(async () => storage('refreshToken', null));
  expect(readPersistedTokens()?.accessToken).toBe('B');
  expect(getState().auth.sessionId).not.toBe(previous);
  expect(request).toHaveBeenCalledTimes(4);
  await act(async () => first.resolve({ id: 1 }));
  expect(getState().auth.user).toBeNull();
  expect(container.textContent).toBe('loading');
  await act(async () => second.resolve({ id: 2 }));
  expect(container.textContent).toBe('loading');
  await visit('/purchases');
  expect(container.textContent).toBe('content');
  await visit('/projects-list');
  expect(container.textContent).toBe('loading');
  await visit('/tasks/123');
  expect(container.textContent).toBe('loading');
  await act(async () => menu.resolve([]));
  expect(container.textContent).toBe('content');
  expect(getState().auth.user?.id).toBe(2);
});

it('keeps one profile request on token rotation and reloads after a remote logout', async () => {
  const profile = Promise.withResolvers<{ id: number }>();
  request.mockReturnValueOnce(profile.promise).mockResolvedValueOnce([])
    .mockResolvedValueOnce({ id: 2 }).mockResolvedValueOnce([]);
  const previous = 'header.' + btoa(JSON.stringify({ id: 1, nonce: 1 })) + '.signature';
  const next = 'header.' + btoa(JSON.stringify({ id: 1, nonce: 2 })) + '.signature';
  dispatch(setTokens({ accessToken: previous, refreshToken: 'refresh-A' }));
  await visit('/purchases');
  const sessionId = getState().auth.sessionId;
  writeTokens(next);
  await act(async () => storage('accessToken', JSON.stringify(next)));
  expect(getState().auth.sessionId).toBe(sessionId);
  await act(async () => profile.resolve({ id: 1 }));
  expect(container.textContent).toBe('content');
  expect(request).toHaveBeenCalledTimes(2);
  localStorage.clear();
  await act(async () => storage('accessToken', null));
  expect(container.textContent).toBe('login');
  expect(getState().auth.sessionId).toBeNull();
  writeTokens('B');
  await act(async () => storage('refreshToken', JSON.stringify('refresh-B')));
  expect(getState().auth.user?.id).toBe(2);
  expect(request).toHaveBeenCalledTimes(4);
});

it('starts exactly one profile load after login and reports a profile failure', async () => {
  request.mockResolvedValueOnce({ token: 'A', refresh_token: 'refresh-A' })
    .mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce([]);
  await visit('/purchases');
  expect(container.textContent).toBe('login');
  await act(async () => { await dispatch(login('fixture', 'fixture')); });
  expect(container.textContent).toBe('error');
  expect(request).toHaveBeenCalledTimes(3);
});

it('hides an already loaded profile when the previous logout arrives after replacement tokens', async () => {
  const profile = Promise.withResolvers<{ id: number }>();
  request.mockResolvedValueOnce({ id: 1 }).mockResolvedValueOnce([])
    .mockReturnValueOnce(profile.promise).mockResolvedValueOnce([]);
  writeTokens('A');
  await visit('/purchases');
  expect(container.textContent).toBe('content');
  writeTokens('B');
  await act(async () => storage('accessToken', null));
  expect(container.textContent).toBe('loading');
  expect(getState().auth.user).toBeNull();
  expect(readPersistedTokens()).toEqual({ accessToken: 'B', refreshToken: 'refresh-B' });
  await act(async () => profile.resolve({ id: 2 }));
  expect(getState().auth.user?.id).toBe(2);
  expect(container.textContent).toBe('content');
});

it('does not let a delayed local login replace an imported session', async () => {
  const response = Promise.withResolvers<{ token: string; refresh_token: string }>();
  request.mockReturnValueOnce(response.promise).mockResolvedValueOnce({ id: 2 }).mockResolvedValueOnce([]);
  await visit('/purchases');
  let pending!: ReturnType<ReturnType<typeof login>>;
  await act(async () => { pending = dispatch(login('fixture', 'fixture')); });
  writeTokens('B');
  await act(async () => storage('accessToken', JSON.stringify('B')));
  await act(async () => {
    response.resolve({ token: 'A', refresh_token: 'refresh-A' });
    await pending;
  });
  expect(getState().auth.user?.id).toBe(2);
  expect(readPersistedTokens()?.accessToken).toBe('B');
  expect(request).toHaveBeenCalledTimes(3);
});
