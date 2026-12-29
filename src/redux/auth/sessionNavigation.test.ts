import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { store } from '@/redux/store';
import { clearUser, setTokens, syncTokens, userFetched, userProjectsReplaced } from './authSlice';
import { fetchMe, logout } from './authThunk';
import { readPersistedTokens } from '@/redux/middleware/authStorageListener';

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
const { unsubscribe } = vi.hoisted(() => ({ unsubscribe: vi.fn() }));
vi.mock('@/features/Notifications/utils/pushUtils', () => ({ disablePushSubscription: unsubscribe }));
vi.mock('@/lib/api', () => ({ apiFetch: request }));

const { dispatch, getState } = store;
const user = {
  id: 1, login: 'fixture', roles: ['ROLE_USER'], firstname: 'A', lastname: 'B', patronymic: '',
  avatarUrl: null, projects: [],
};
const projects = [{
  id: 7, name: 'Список', description: null, entryBoardId: 12, entryHref: '/projects/7', folderId: null,
  position: 1, isOwner: true, isProjectAdmin: true,
}];

beforeEach(() => {
  dispatch(clearUser());
  dispatch(setTokens({ accessToken: 'session', refreshToken: 'refresh' }));
  request.mockReset();
  unsubscribe.mockReset().mockResolvedValue(undefined);
});

afterEach(() => { vi.unstubAllGlobals(); });

function startSession() {
  let resolve!: (items: typeof projects) => void;
  const navigation = new Promise<typeof projects>(done => { resolve = done; });
  request.mockImplementation((url: string) => url.endsWith('/projects/me') ? navigation : Promise.resolve(user));
  const pending = dispatch(fetchMe('session'));
  return { resolve, pending };
}

it('publishes the verified profile before the project menu and then populates the menu', async () => {
  const { resolve, pending } = startSession();
  await Promise.resolve();
  await Promise.resolve();
  expect.soft(getState().auth.user?.id).toBe(1);
  expect.soft(getState().auth.loading).toBe(true);
  resolve(projects);
  await pending;
  expect(request).toHaveBeenCalledTimes(2);
  expect(getState().auth.user?.projects).toEqual(projects);
  expect(getState().auth.loading).toBe(false);
});

it.each(['logout', 'switch', 'newer menu'])('does not write an obsolete menu on %s', async (change) => {
  const { resolve, pending } = startSession();
  await Promise.resolve();
  await Promise.resolve();
  if (change === 'logout') dispatch(clearUser());
  if (change === 'switch') dispatch(userFetched({ ...user, id: 2 }));
  if (change === 'newer menu') dispatch(userProjectsReplaced([{ ...projects[0], id: 8 }]));
  resolve(projects);
  await pending;
  if (change === 'logout') expect(getState().auth.user).toBeNull();
  if (change === 'switch') expect(getState().auth.user).toMatchObject({ id: 2, projects: [] });
  if (change === 'newer menu') expect(getState().auth.user?.projects[0]?.id).toBe(8);
  expect(getState().auth.loading).toBe(false);
});

it('accepts token renewal while fetching a menu for the same user', async () => {
  const { resolve, pending } = startSession();
  await Promise.resolve();
  dispatch(setTokens({ accessToken: 'new', refreshToken: 'new-refresh' }));
  resolve(projects);
  await pending;
  expect(getState().auth.user?.projects).toEqual(projects);
});

it('does not authorize a visitor on project data alone', async () => {
  request.mockImplementation(async (url: string) => {
    if (url.endsWith('/projects/me')) return projects;
    throw new Error('offline');
  });
  await dispatch(fetchMe('session'));
  expect(getState().auth).toMatchObject({ user: null, loading: false, error: 'offline' });
});

it('keeps the profile when the project service is unavailable', async () => {
  request.mockImplementation(async (url: string) => {
    if (url.endsWith('/projects/me')) throw new Error('offline');
    return user;
  });
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    await dispatch(fetchMe('session'));
    expect(getState().auth.user).toMatchObject({ id: 1, projects: [] });
    expect(getState().auth.loading).toBe(false);
  } finally {
    log.mockRestore();
  }
});

it.each(['success', 'failure'])('ignores a late profile %s during the next login', async (outcome) => {
  const old = Promise.withResolvers<typeof user>();
  const current = Promise.withResolvers<typeof user>();
  request.mockReturnValueOnce(old.promise).mockResolvedValueOnce(projects)
    .mockReturnValueOnce(current.promise).mockResolvedValueOnce([]);
  const first = dispatch(fetchMe('session'));
  dispatch(clearUser());
  dispatch(syncTokens({ accessToken: 'next', refreshToken: 'next-refresh' }));
  const second = dispatch(fetchMe('next'));
  if (outcome === 'failure') old.reject(new Error('obsolete'));
  else old.resolve(user);
  await first;
  expect.soft(getState().auth).toMatchObject({ loading: true, user: null, error: null });
  current.resolve({ ...user, id: 2 });
  await second;
  expect(getState().auth).toMatchObject({ loading: false, user: { id: 2, projects: [] }, error: null });
});

it('discards an earlier profile even when two loads use the same token', async () => {
  const old = Promise.withResolvers<typeof user>();
  const menu = Promise.withResolvers<typeof projects>();
  request.mockReturnValueOnce(old.promise).mockResolvedValueOnce([])
    .mockResolvedValueOnce({ ...user, id: 2 }).mockReturnValueOnce(menu.promise);
  const first = dispatch(fetchMe('session'));
  const second = dispatch(fetchMe('session'));
  old.resolve(user);
  await first;
  menu.resolve(projects);
  await second;
  expect(getState().auth.user).toMatchObject({ id: 2, projects });
});

it('does not clear a newer session while waiting for push unsubscribe', async () => {
  const remote = vi.fn();
  vi.stubGlobal('fetch', remote);
  const done = Promise.withResolvers<void>();
  unsubscribe.mockReturnValueOnce(done.promise);
  const first = startSession();
  first.resolve([]);
  await first.pending;
  const pending = dispatch(logout('refresh'));
  dispatch(clearUser());
  dispatch(setTokens({ accessToken: 'next', refreshToken: 'next-refresh' }));
  request.mockResolvedValueOnce({ ...user, id: 2 }).mockResolvedValueOnce([]);
  await dispatch(fetchMe('next'));
  done.resolve();
  await pending;
  expect(getState().auth.user?.id).toBe(2);
  expect(readPersistedTokens()?.accessToken).toBe('next');
  expect(unsubscribe).toHaveBeenCalledTimes(1);
});

it.each(['refresh', null])('clears local state and revokes only an available token (%s)', async refresh => {
  const remote = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal('fetch', remote);
  unsubscribe.mockRejectedValueOnce(new Error('offline'));
  await dispatch(logout(refresh));
  expect(unsubscribe).toHaveBeenCalledExactlyOnceWith('session');
  expect(getState().auth.accessToken).toBeNull();
  expect(readPersistedTokens()).toBeNull();
  expect(remote).toHaveBeenCalledTimes(refresh ? 1 : 0);
});
