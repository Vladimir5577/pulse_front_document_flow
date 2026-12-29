import { act } from 'react';
import { jsx } from 'react/jsx-runtime';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { usePurchaseDecisionInbox } from '@/features/Purchases/hooks/usePurchaseDecisionInbox';
import { clearUser, setTokens, userFetched } from '@/redux/auth/authSlice';
import {
  incomingListActiveChanged,
  setIncomingFilters,
  setIncomingPage,
} from '@/redux/documentsFlow/documentsFlowSlice';
import { fetchIncomingDocuments, fetchNewIncomingCount } from '@/redux/documentsFlow/documentsFlowThunk';
import {
  purchaseDecisionQueueActiveChanged,
  purchaseDecisionQueueFetched,
  purchaseDecisionRemoved,
  purchaseDetailFetched,
  purchaseDetailSynced,
} from '@/redux/purchases/purchasesSlice';
import { fetchPurchaseDecisionCount, fetchPurchaseDecisionRequired, fetchPurchaseDecisionWindow } from '@/redux/purchases/purchasesThunk';
import { store } from '@/redux/store';
import type { PurchaseDetail } from '@/types/features/purchases';
import { fetchNotificationsLatest } from './notificationsThunk';

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/lib/api', () => ({ apiFetch: request }));

const queue = '/spa/api/purchase/purchases/decision-required';
const incoming = '/spa/api/documents-flow/incoming';
const latest = '/spa/api/notifications/latest?limit=20';
const events = [{ id: 61, type: 'PURCHASE_COMMENT' }, { id: 62, type: 'DOCUMENT_INCOMING' }];
const list = { items: [], pagination: { current_page: 1, total_items: 0 } };
const dispatch = store.dispatch;

function login(id: number) {
  dispatch(clearUser());
  dispatch(setTokens({ accessToken: 'token-' + id, refreshToken: 'refresh-' + id }));
  dispatch(userFetched({
    id, login: 'reader', roles: [], firstname: '', lastname: '', patronymic: '', avatarUrl: null, projects: [],
  }));
}

function notify(notifications = events) {
  request.mockResolvedValueOnce({ unreadCount: 0, unreadDocumentsCount: 0, notifications });
  return dispatch(fetchNotificationsLatest());
}

function paths() {
  return request.mock.calls.map(([path]) => path);
}

beforeEach(() => {
  login(1);
  request.mockReset().mockImplementation(async (path: string) => {
    if (path === queue + '/index') return { items: [{ id: 4, pay: true }, { id: 12, pay: false }], total: 2 };
    if (path === queue + '/count') return { total: 10 };
    if (path === incoming + '/count') return { total: 19 };
    if (path.startsWith(incoming + '?')) return list;
    throw new Error(path);
  });
});

describe('Dashboard counts and notifications', () => {
  it('keeps a specific purchase local through an overlapping notification and clears it after a decision or close', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const root = createRoot(document.createElement('div'));
    let inbox!: ReturnType<typeof usePurchaseDecisionInbox>;
    function Probe() {
      inbox = usePurchaseDecisionInbox({ enabled: false });
      return null;
    }
    const card = { id: 51 } as PurchaseDetail;
    dispatch(purchaseDetailFetched(card));
    dispatch(purchaseDecisionQueueActiveChanged(true));
    await notify([]);
    const pending = Promise.withResolvers<unknown>();
    try {
      await act(async () => root.render(jsx(Provider, { store, children: jsx(Probe, {}) })));
      request.mockReturnValueOnce(pending.promise);
      await act(async () => {
        inbox.open(card.id, card);
        await notify([events[0]]);
        pending.resolve({ items: [{ id: 9 }], total: 1 });
      });
      expect(inbox.queue.map(item => item.id)).toEqual([51, 4, 12]);
      expect(inbox.queueLoading).toBe(false);
      expect(store.getState().purchases).toMatchObject({ decisionCount: 2, decisionQueue: [{ id: 4 }, { id: 12 }] });
      const updated = { ...card, title: 'updated' };
      await act(async () => { dispatch(purchaseDetailSynced(updated)); });
      expect(inbox.queue[0]).toEqual(updated);
      const ordered = [1, 2, 3, 4, 5, 51, 7].map(id => ({ id, pay: false }));
      await act(async () => { dispatch(purchaseDecisionQueueFetched(ordered)); });
      expect(inbox.queue).toEqual(ordered);
      await act(async () => inbox.handleDecided(51));
      expect(inbox.queue.map(item => item.id)).toEqual([4, 12]);
      request.mockRejectedValueOnce(new Error('offline'));
      await act(async () => inbox.open(51, updated));
      expect(inbox.queue[0]).toEqual(updated);
      await act(async () => inbox.setOpen(false));
      expect(inbox.queue.map(item => item.id)).toEqual([4, 12]);
      await act(async () => inbox.open(51));
      expect(inbox.queue.map(item => item.id)).toEqual([4, 12]);
      await act(async () => inbox.open(51, updated));
      await act(async () => login(2));
      expect(inbox.queue).toEqual([]);
      expect(inbox.isOpen).toBe(false);
      await act(async () => login(1));
      expect(inbox.queue).toEqual([]);
      expect(inbox.isOpen).toBe(false);
    } finally {
      await act(async () => root.unmount());
      vi.unstubAllGlobals();
    }
  });

  it('remembers page one immediately even if the incoming screen closes before refresh finishes', async () => {
    dispatch(incomingListActiveChanged(true));
    dispatch(setIncomingPage(3));
    dispatch(setIncomingFilters({ status: 'VIEWED' }));
    await notify([]);
    const pending = Promise.withResolvers<typeof list>();
    request.mockResolvedValueOnce({ notifications: [events[1]] }).mockReturnValueOnce(pending.promise);
    await dispatch(fetchNotificationsLatest());
    dispatch(incomingListActiveChanged(false));
    pending.resolve(list);
    await pending.promise;
    expect(store.getState().documentsFlow.inDocuments).toMatchObject({
      page: 1, loading: false, filters: { status: 'VIEWED' }, pagination: null,
    });
    expect(paths()).toContain(incoming + '?page=1&page_size=10&status=VIEWED');
  });

  it('settles a failed silent refresh that superseded the visible spinner', async () => {
    dispatch(incomingListActiveChanged(true));
    const pending = Promise.withResolvers<typeof list>();
    request.mockReturnValueOnce(pending.promise).mockRejectedValueOnce(new Error('offline'));
    const first = dispatch(fetchIncomingDocuments({ page: 3 }));
    await expect(dispatch(fetchIncomingDocuments({ page: 1, silent: true }))).resolves.toBeUndefined();
    pending.resolve(list);
    await first;
    expect(request.mock.calls[1][1].isCustomErrorHandler).toBe(true);
    expect(store.getState().documentsFlow.inDocuments).toMatchObject({ loading: false, error: 'offline' });
    await dispatch(fetchIncomingDocuments({ silent: true }));
    expect(store.getState().documentsFlow.inDocuments).toMatchObject({ loading: false, error: null });
  });

  it('keeps a page chosen manually after a notification, even when the older refresh resolves last', async () => {
    dispatch(incomingListActiveChanged(true));
    await notify([]);
    const pending = Promise.withResolvers<typeof list>();
    request.mockResolvedValueOnce({ notifications: [events[1]] }).mockReturnValueOnce(pending.promise);
    await dispatch(fetchNotificationsLatest());
    dispatch(setIncomingPage(4));
    request.mockResolvedValueOnce({ ...list, pagination: { current_page: 4 } });
    await dispatch(fetchIncomingDocuments({ page: 4 }));
    pending.resolve(list);
    await pending.promise;
    expect(store.getState().documentsFlow.inDocuments).toMatchObject({
      page: 4, pagination: { current_page: 4 }, loading: false,
    });
  });

  it('keeps count-only requests independent from the queue, with the current authorization', async () => {
    await dispatch(fetchPurchaseDecisionCount());
    await dispatch(fetchNewIncomingCount());
    expect(paths()).toEqual([queue + '/count', incoming + '/count']);
    for (const [, options] of request.mock.calls) {
      expect(options).toMatchObject({
        credentials: 'include', method: 'GET', headers: { Authorization: 'Bearer token-1' },
      });
    }
    expect(store.getState().purchases).toMatchObject({ decisionQueue: [], decisionCount: 10, decisionQueueLoaded: false });
    expect(store.getState().documentsFlow.newIncomingCount).toBe(19);
  });

  it('distinguishes a failed or malformed index from a confirmed empty queue and recovers', async () => {
    request.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ items: [], total: 1 });
    for (let attempt = 0; attempt < 2; attempt += 1) {
      await expect(dispatch(fetchPurchaseDecisionRequired({ foreground: true }))).rejects.toThrow();
      expect(store.getState().purchases).toMatchObject({
        decisionQueueLoading: false, decisionQueueLoaded: false, decisionQueueError: true,
      });
    }
    request.mockResolvedValueOnce({ items: [], total: 0 });
    await dispatch(fetchPurchaseDecisionRequired({ foreground: true }));
    expect(store.getState().purchases).toMatchObject({
      decisionQueueLoading: false, decisionQueueLoaded: true, decisionQueueError: false,
    });
  });

  it('does not reload on initial notifications, duplicate IDs or a fresh login', async () => {
    await notify();
    await notify();
    login(2);
    await notify([{ id: 90, type: 'DOCUMENT_INCOMING' }]);
    expect(paths()).toEqual([latest, latest, latest]);
  });

  it('refreshes only counts off screen and returns to page 1 without losing filters', async () => {
    dispatch(setIncomingFilters({ status: 'VIEWED' }));
    dispatch(setIncomingPage(3));
    await notify([]);
    await notify();
    expect(paths()).toEqual([latest, latest, queue + '/count', incoming + '/count']);
    expect(store.getState().documentsFlow.inDocuments.page).toBe(1);
    dispatch(incomingListActiveChanged(true));
    await dispatch(fetchIncomingDocuments());
    expect(paths().at(-1)).toContain('?page=1&page_size=10&status=VIEWED');
  });

  it('refreshes the visible lists once and keeps their authoritative count separate from any fallback card', async () => {
    dispatch(incomingListActiveChanged(true));
    dispatch(purchaseDecisionQueueActiveChanged(true));
    await notify([]);
    await notify();
    await notify();
    expect(paths()).toEqual([latest, latest, queue + '/index', incoming + '?page=1&page_size=10', incoming + '/count', latest]);
    expect(store.getState().purchases.decisionQueue.map(item => item.id)).toEqual([4, 12]);
    dispatch(purchaseDecisionQueueFetched([{ id: 51, pay: false }]));
    expect(store.getState().purchases.decisionCount).toBe(2);
  });

  it('fetches only authorized cards, drops missing entries and preserves a newer edit', async () => {
    await dispatch(fetchPurchaseDecisionRequired());
    const card = { id: 12, actions: {}, stages: [] } as unknown as PurchaseDetail;
    const signal = new AbortController().signal;
    request.mockResolvedValueOnce({ items: [card], total: 1 });
    await dispatch(fetchPurchaseDecisionWindow([4, 12], signal));
    expect(paths()).toEqual([queue + '/index', queue + '?ids=4,12']);
    expect(request.mock.calls[1][1]).toMatchObject({ headers: { Authorization: 'Bearer token-1' }, signal });
    expect(store.getState().purchases).toMatchObject({
      decisionQueue: [{ id: 12, pay: false }], decisionCount: 1, decisionWindow: [card],
    });
    const pending = Promise.withResolvers<unknown>();
    request.mockReturnValueOnce(pending.promise);
    const refresh = dispatch(fetchPurchaseDecisionWindow([12], signal));
    const updated = { ...card, title: 'newer' };
    dispatch(purchaseDetailSynced(updated));
    pending.resolve({ items: [card] });
    await refresh;
    expect(store.getState().purchases.decisionWindow).toEqual([updated]);
  });

  it('retains the active window through a background index error and its retry until access is lost', async () => {
    await dispatch(fetchPurchaseDecisionRequired());
    const card = { id: 12, actions: {}, stages: [] };
    request.mockResolvedValueOnce({ items: [card] });
    await dispatch(fetchPurchaseDecisionWindow([12], new AbortController().signal));
    request.mockRejectedValueOnce(new Error('503'));
    await dispatch(fetchPurchaseDecisionRequired({ silent: true }));
    expect(store.getState().purchases).toMatchObject({ decisionQueueError: true, decisionWindow: [card] });
    const pending = Promise.withResolvers<unknown>();
    request.mockReturnValueOnce(pending.promise);
    const retry = dispatch(fetchPurchaseDecisionRequired({ foreground: true }));
    expect(store.getState().purchases).toMatchObject({ decisionQueueLoading: true, decisionWindow: [card] });
    pending.resolve({ items: [{ id: 12, pay: false }], total: 1 });
    await retry;
    expect(store.getState().purchases).toMatchObject({ decisionQueueError: false, decisionWindow: [card] });
    dispatch(purchaseDecisionQueueFetched([{ id: 13, pay: false }]));
    expect(store.getState().purchases.decisionWindow).toEqual([]);
  });

  it('opens an inline queue without extra requests and syncs an edit during an index refresh', async () => {
    const card = { id: 12, actions: {}, stages: [] } as unknown as PurchaseDetail;
    const inline = { items: [{ id: 12, pay: false }], cards: [card], total: 1 };
    request.mockResolvedValueOnce(inline);
    await dispatch(fetchPurchaseDecisionRequired({ foreground: true }));
    expect(paths()).toEqual([queue + '/index']);
    expect(store.getState().purchases.decisionQueue).toEqual([card]);
    const pending = Promise.withResolvers<unknown>();
    request.mockReturnValueOnce(pending.promise);
    const refresh = dispatch(fetchPurchaseDecisionRequired({ silent: true }));
    const edited = { ...card, title: 'changed' };
    dispatch(purchaseDetailSynced(edited));
    pending.resolve(inline);
    await refresh;
    expect(store.getState().purchases.decisionQueue).toEqual([edited]);
    dispatch(purchaseDecisionQueueFetched([12, 13, 14, 15, 16, 17].map((id) => ({ id, pay: false }))));
    expect(store.getState().purchases.decisionWindow).toEqual([edited]);
    dispatch(purchaseDecisionQueueFetched([13, 14, 15, 16, 17, 18].map((id) => ({ id, pay: false }))));
    expect(store.getState().purchases.decisionWindow).toEqual([]);
  });

  it('ignores late windows after navigation, a refreshed index, removal or a new account', async () => {
    for (const change of ['abort', 'refresh', 'remove', 'login']) {
      await dispatch(fetchPurchaseDecisionRequired());
      const pending = Promise.withResolvers<unknown>();
      const controller = new AbortController();
      request.mockReturnValueOnce(pending.promise);
      const load = dispatch(fetchPurchaseDecisionWindow([4], controller.signal));
      if (change === 'abort') controller.abort();
      if (change === 'refresh') await dispatch(fetchPurchaseDecisionRequired());
      if (change === 'remove') dispatch(purchaseDecisionRemoved(4));
      if (change === 'login') login(2);
      pending.resolve({ items: [{ id: 4, actions: {}, stages: [] }] });
      await load;
      expect(store.getState().purchases.decisionWindow).toEqual([]);
    }
  });

  it('does not replace a newer decision with a late count or an older queue', async () => {
    const oldCount = Promise.withResolvers<{ total: number }>();
    const oldQueue = Promise.withResolvers<{ total: number; items: { id: number }[] }>();
    request.mockReturnValueOnce(oldCount.promise).mockReturnValueOnce(oldQueue.promise);
    const first = dispatch(fetchPurchaseDecisionCount());
    const second = dispatch(fetchPurchaseDecisionRequired());
    dispatch(purchaseDecisionRemoved(5));
    await dispatch(fetchPurchaseDecisionRequired({ silent: true }));
    oldCount.resolve({ total: 50 });
    oldQueue.resolve({ total: 1, items: [{ id: 5 }] });
    await Promise.all([first, second]);
    expect(store.getState().purchases).toMatchObject({ decisionCount: 2, decisionQueue: [{ id: 4 }, { id: 12 }] });
  });

  it('ignores a superseded bell response that would restore old IDs', async () => {
    await notify([]);
    const old = Promise.withResolvers<{ notifications: typeof events }>();
    request.mockReturnValueOnce(old.promise);
    const pending = dispatch(fetchNotificationsLatest());
    await notify([{ id: 66, type: 'OTHER' }]);
    old.resolve({ notifications: events });
    await pending;
    expect(paths()).toEqual([latest, latest, latest]);
    expect(store.getState().notifications.latest[0]?.id).toBe(66);
  });

  it('does not apply pending responses after switching accounts', async () => {
    const old = Promise.withResolvers<unknown>();
    request.mockReturnValue(old.promise);
    const pending = [
      dispatch(fetchPurchaseDecisionCount()), dispatch(fetchPurchaseDecisionRequired()),
      dispatch(fetchNewIncomingCount()), dispatch(fetchIncomingDocuments()), dispatch(fetchNotificationsLatest()),
    ];
    login(2);
    old.resolve({ ...list, total: 51, items: [{ id: 51 }], notifications: events });
    await Promise.all(pending);
    const state = store.getState();
    expect(state.purchases).toMatchObject({ decisionQueue: [], decisionCount: 0 });
    expect(state.documentsFlow).toMatchObject({ newIncomingCount: 0, inDocuments: { items: [] } });
    expect(state.notifications).toMatchObject({ latest: [], latestLoaded: false });
  });

  it('keeps previous counts when the refresh fails or returns an invalid number', async () => {
    await dispatch(fetchPurchaseDecisionCount());
    await dispatch(fetchNewIncomingCount());
    for (const fetchCount of [fetchPurchaseDecisionCount, fetchNewIncomingCount]) {
      request.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ total: -1 });
      await dispatch(fetchCount());
      await dispatch(fetchCount());
    }
    expect(store.getState().purchases.decisionCount).toBe(10);
    expect(store.getState().documentsFlow.newIncomingCount).toBe(19);
  });

  it('does not roll back a newer filter or revive an old page after the screen closes', async () => {
    dispatch(incomingListActiveChanged(true));
    const old = Promise.withResolvers<typeof list>();
    request.mockReturnValueOnce(old.promise);
    const first = dispatch(fetchIncomingDocuments({ page: 3 }));
    dispatch(setIncomingFilters({ status: 'NEW' }));
    await dispatch(fetchIncomingDocuments({ page: 1 }));
    old.resolve(list);
    await first;
    expect(store.getState().documentsFlow.inDocuments).toMatchObject({ page: 1, filters: { status: 'NEW' } });
    const pending = dispatch(fetchIncomingDocuments({ page: 5 }));
    dispatch(incomingListActiveChanged(false));
    await pending;
    expect(store.getState().documentsFlow.inDocuments).toMatchObject({ page: 1, loading: false });
  });

  it('uses the latest count and accepts zero after a status change', async () => {
    const old = Promise.withResolvers<{ total: number }>();
    await dispatch(fetchNewIncomingCount());
    request.mockReturnValueOnce(old.promise).mockResolvedValueOnce({ total: 0 });
    const pending = dispatch(fetchNewIncomingCount());
    await dispatch(fetchNewIncomingCount());
    old.resolve({ total: 81 });
    await pending;
    expect(store.getState().documentsFlow.newIncomingCount).toBe(0);
  });
});
