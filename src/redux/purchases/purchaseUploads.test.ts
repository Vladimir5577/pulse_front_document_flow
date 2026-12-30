import { beforeEach, expect, it, vi } from 'vitest';
import { clearUser, setTokens, userFetch, userFetched } from '@/redux/auth/authSlice';
import { store } from '@/redux/store';
import type { PurchaseDetail } from '@/types/features/purchases';
import { purchaseDecisionQueueFetched, purchaseDetailFetched } from './purchasesSlice';
import { fetchPurchaseDetail, syncPurchaseDetail, uploadPurchaseFiles } from './purchasesThunk';

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/lib/api', () => ({ apiFetch: request }));

const path = '/spa/api/purchase/purchases/7';
const dispatch = store.dispatch;
const files = Array.from({ length: 20 }, (_, index) => ({
  file: new File([String(index)], index + '.pdf'),
  type: index % 2 ? 'TECHNICAL_SPEC' : 'OTHER',
}));

function login(id: number) {
  dispatch(clearUser());
  dispatch(setTokens({ accessToken: 'test', refreshToken: 'refresh' }));
  dispatch(userFetch());
  dispatch(userFetched({
    id, login: 'test', roles: [], firstname: '', lastname: '', patronymic: '', avatarUrl: null, projects: [],
  }));
}

beforeEach(() => {
  login(12);
  request.mockReset().mockResolvedValue({ id: 7, files: [] });
});

it.each([0, 1, 5, 10, 20])('uploads %i files in order with one final detail read', async (count) => {
  let active = false;
  request.mockImplementation(async (url: string, options: RequestInit) => {
    expect(active).toBe(false);
    active = true;
    if (options.method === 'POST') {
      expect(url).toBe(path + '/files');
      const index = request.mock.calls.length - 1;
      const form = options.body as FormData;
      expect(form.get('file')).toBe(files[index].file);
      expect(form.get('type')).toBe(files[index].type);
    } else {
      expect(url).toBe(path);
    }
    await Promise.resolve();
    active = false;
    return { id: 7 };
  });
  await dispatch(uploadPurchaseFiles(7, files.slice(0, count)));
  expect(request.mock.calls.map(([url]) => url)).toEqual(count ? [...Array(count).fill(path + '/files'), path] : []);
});

it('stops a decision on a failed upload and refreshes earlier successful files', async () => {
  const error = new Error('upload failed');
  request.mockResolvedValueOnce({ id: 1 }).mockRejectedValueOnce(error);
  await expect(dispatch(uploadPurchaseFiles(7, files))).rejects.toBe(error);
  expect(request.mock.calls.map(([url]) => url)).toEqual([path + '/files', path + '/files', path]);
});

it('continues draft attachments and reports just the rejected files', async () => {
  const onFileError = vi.fn();
  request.mockRejectedValueOnce(new Error('first')).mockResolvedValueOnce({ id: 4 }).mockRejectedValueOnce(new Error('last'));
  await dispatch(uploadPurchaseFiles(7, files.slice(0, 3), { onFileError }));
  expect(onFileError).toHaveBeenCalledTimes(2);
  expect(request.mock.calls.map(([url]) => url)).toEqual([path + '/files', path + '/files', path + '/files', path]);
});

it('does not read the card when no file was uploaded', async () => {
  request.mockRejectedValue(new Error('offline'));
  const onFileError = vi.fn();
  await dispatch(uploadPurchaseFiles(7, files.slice(0, 2), { onFileError }));
  expect(onFileError).toHaveBeenCalledTimes(2);
  expect(request).toHaveBeenCalledTimes(2);
});

it('preserves contract binding and synchronizes without switching the current card', async () => {
  await dispatch(uploadPurchaseFiles(7, files.slice(0, 2), { refresh: syncPurchaseDetail, contractFileId: 19 }));
  for (const [, options] of request.mock.calls.slice(0, 2)) expect(options.body.get('contractFileId')).toBe('19');
  expect(request.mock.calls[2][0]).toBe(path);
  expect(store.getState().purchases.detail).toBeNull();
});

it('propagates a failed final card refresh before any subsequent action', async () => {
  request.mockResolvedValueOnce({ id: 1 }).mockRejectedValueOnce(new Error('reload failed'));
  await expect(dispatch(uploadPurchaseFiles(7, files.slice(0, 1)))).rejects.toThrow('reload failed');
});

it('stops a batch on logout', async () => {
  request.mockImplementationOnce(async () => {
    dispatch(clearUser());
    return { id: 1 };
  });
  await expect(dispatch(uploadPurchaseFiles(7, files))).rejects.toThrow();
  expect(request).toHaveBeenCalledTimes(1);
});

it.each([
  [fetchPurchaseDetail, 13], [fetchPurchaseDetail, 12],
  [syncPurchaseDetail, 13], [syncPurchaseDetail, 12],
] as const)('rejects the final read after a new session starts (%s, id %i)', async (refresh, id) => {
  const started = Promise.withResolvers<void>();
  const pending = Promise.withResolvers<PurchaseDetail>();
  request.mockResolvedValueOnce({ id: 1 }).mockImplementationOnce(() => {
    started.resolve();
    return pending.promise;
  });
  const next = vi.fn();
  const upload = dispatch(uploadPurchaseFiles(7, files.slice(0, 1), { refresh })).then(next);
  await started.promise;
  login(id);
  const card = { id: 7, title: 'new session', stages: [], actions: {} } as unknown as PurchaseDetail;
  dispatch(purchaseDetailFetched(card));
  dispatch(purchaseDecisionQueueFetched([card]));
  pending.resolve({ ...card, title: 'old session' });
  await expect(upload).rejects.toThrow('Сессия изменилась');
  expect(next).not.toHaveBeenCalled();
  expect(store.getState().purchases).toMatchObject({ detail: card, decisionQueue: [card], detailError: null });
});
