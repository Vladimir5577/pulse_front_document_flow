import { configureStore } from '@reduxjs/toolkit';
import { beforeEach, expect, it, vi } from 'vitest';

import type { AppDispatch } from '@/redux/store';
import inventory, { inventoryNomenclatureSearchChanged, inventoryNomenclatureSortChanged } from './inventorySlice';
import {
  deleteInventoryNomenclature, ensureInventoryReferences, fetchInventoryNomenclature,
  saveInventoryNomenclature, searchInventoryNomenclature,
} from './inventoryThunk';

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/lib/api', () => ({ apiFetch: request }));
vi.mock('@/lib/download', () => ({ downloadAuthedFile: vi.fn() }));

const base = '/spa/api/inventory/nomenclature';
const entry = { id: 9, name: 'Монитор' };
const page = {
  nomenclature: [entry],
  pagination: { current_page: 2, total_items: 21, total_pages: 2, items_per_page: 20 },
};

function setup() {
  const store = configureStore({ reducer: { inventory, auth: () => ({ accessToken: 'test' }) } });
  return { dispatch: store.dispatch as AppDispatch, state: () => store.getState().inventory };
}

beforeEach(() => {
  request.mockReset().mockImplementation(async (url, { method }) => {
    if (url.endsWith('/categories')) return { categories: [] };
    if (method === 'GET') return page;
    return { nomenclature: entry };
  });
});

it('loads categories once and searches only the bounded picker endpoint', async () => {
  const { dispatch, state } = setup();
  await dispatch(ensureInventoryReferences());
  await dispatch(ensureInventoryReferences());
  await dispatch(searchInventoryNomenclature(''));
  await dispatch(searchInventoryNomenclature('  abc  '));
  expect(request.mock.calls.map(([url]) => url)).toEqual([
    '/spa/api/inventory/categories', base + '?limit=30', base + '?limit=30&search=abc',
  ]);
  expect(state().nomenclatureOptions).toEqual([entry]);
  expect(state().nomenclature).toEqual([]);
});

it('selects the created entry without an unbounded refresh', async () => {
  const { dispatch, state } = setup();
  expect(await dispatch(saveInventoryNomenclature(null, { name: entry.name }))).toEqual(entry);
  expect(state().nomenclatureOptions).toEqual([entry]);
  expect(request).toHaveBeenCalledTimes(1);
});

it('keeps pagination and filters during create, edit and delete', async () => {
  const { dispatch, state } = setup();
  dispatch(inventoryNomenclatureSearchChanged('  abc '));
  dispatch(inventoryNomenclatureSortChanged({ column: 'name', direction: 'ASC' }));
  for (const mutation of [
    () => dispatch(saveInventoryNomenclature(null, { name: entry.name })),
    () => dispatch(saveInventoryNomenclature(entry.id, { name: entry.name })),
    () => dispatch(deleteInventoryNomenclature(entry.id)),
  ]) {
    await mutation();
    await dispatch(fetchInventoryNomenclature(2));
  }
  expect(request.mock.calls.map(([, options]) => options.method)).toEqual([
    'POST', 'GET', 'PATCH', 'GET', 'DELETE', 'GET',
  ]);
  const pages = request.mock.calls.filter(([, options]) => options.method === 'GET');
  expect(pages.map(([url]) => url)).toEqual(Array(3).fill(base + '?page=2&page_size=20&search=abc&sort=name&direction=ASC'));
  expect(state().nomenclatureTotal).toBe(21);
  expect(state().nomenclature).toEqual([entry]);
});

it('propagates failed mutations without changing the picker', async () => {
  const { dispatch, state } = setup();
  request.mockRejectedValueOnce(new Error('duplicate'));
  await expect(dispatch(saveInventoryNomenclature(null, { name: entry.name }))).rejects.toThrow('duplicate');
  expect(state().nomenclatureOptions).toEqual([]);
  expect(request).toHaveBeenCalledTimes(1);
});

it('ignores stale picker and page responses after a newer request', async () => {
  const { dispatch, state } = setup();
  const controller = new AbortController();
  let resolve!: (value: unknown) => void;
  const delayed = new Promise((done) => { resolve = done; });
  request.mockReturnValueOnce(delayed).mockReturnValueOnce(delayed);
  const picker = dispatch(searchInventoryNomenclature('old', controller.signal));
  const list = dispatch(fetchInventoryNomenclature(1, controller.signal));
  controller.abort();
  await dispatch(searchInventoryNomenclature('new'));
  await dispatch(fetchInventoryNomenclature(2));
  resolve({ nomenclature: [], pagination: { ...page.pagination, current_page: 1 } });
  await Promise.all([picker, list]);
  expect(state().nomenclatureOptions).toEqual([entry]);
  expect(state().nomenclature).toEqual([entry]);
  expect(state().nomenclaturePage).toBe(2);
});
