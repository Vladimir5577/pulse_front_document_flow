import { configureStore } from '@reduxjs/toolkit';
import { act, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { expect, it, vi } from 'vitest';

import inventory from '@/redux/inventory/inventorySlice';
import InventoryNomenclature from './index';

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/lib/api', () => ({ apiFetch: request }));
vi.mock('@/lib/download', () => ({ downloadAuthedFile: vi.fn() }));
vi.mock('@/lib/utils', () => ({ formatDayMonthTimeHumanized: () => '' }));
vi.mock('next/navigation', () => ({
  usePathname: () => window.location.pathname,
  useSearchParams: () => new URLSearchParams(window.location.search),
}));
vi.mock('@/components/Dialog', () => ({ useConfirm: () => async () => true }));
vi.mock('@/components/Toast', () => ({ toast: { success: vi.fn() } }));
vi.mock('@/components/Pagination', () => ({ Pagination: () => null }));
vi.mock('@/components/ButtonIcon', () => ({
  ButtonIcon: ({ label, onPress }: { label: string; onPress: () => void }) =>
    <button onClick={onPress}>{label}</button>,
}));
vi.mock('@/features/DocumentsFlow/DocumentsFlowTextFilter', () => ({ DocumentsFlowTextFilter: () => null }));
vi.mock('../components/InventoryNav', () => ({ InventoryNav: () => null }));
vi.mock('../components/InventorySheet', () => ({ InventorySheet: () => null }));
vi.mock('../components/InventoryCategorySelect', () => ({ InventoryCategorySelect: () => null }));
vi.mock('../components/InventorySortHeader', () => ({ InventorySortHeader: () => null }));
vi.mock('@heroui-pro/react', () => ({
  Widget: ({ children }: { children: ReactNode }) => children,
  EmptyState: Object.assign(() => null, { Header: 'div', Media: 'div', Description: 'div', Title: 'div' }),
}));
vi.mock('@heroui/react', () => ({
  Table: Object.assign(({ children }: { children: ReactNode }) => children, {
    ScrollContainer: 'div', Content: ({ children }: { children: ReactNode }) => children,
    Header: () => null, Column: () => null, Body: 'div', Row: 'div', Cell: 'div',
  }),
  Chip: Object.assign(() => null, { Label: 'span' }),
  Button: () => null, Input: () => null, TextField: () => null, Skeleton: () => null, Label: () => null,
}));

it('checks admin rights and moves off an empty last page without losing search or order', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const container = document.createElement('div');
  const root = createRoot(container);
  const store = configureStore({
    reducer: {
      inventory,
      auth: (state: { user: { roles: string[] } } = { user: { roles: [] } }, action) =>
        action.type === 'grant' ? { user: { roles: ['ROLE_INVENTORY_ADMIN'] } } : state,
    },
  });
  const render = () => root.render(<Provider store={store}><InventoryNomenclature /></Provider>);
  window.history.replaceState(null, '', '/inventory/nomenclature?search=abc&sort=name&direction=ASC&page=2');
  const base = '/spa/api/inventory/nomenclature';
  request.mockResolvedValueOnce({ categories: [] })
    .mockResolvedValueOnce({ nomenclature: [{ id: 7, name: 'abc' }], pagination: { current_page: 2, total_pages: 2, total_items: 21 } })
    .mockResolvedValueOnce({ success: true })
    .mockResolvedValueOnce({ nomenclature: [], pagination: { current_page: 2, total_pages: 1, total_items: 20 } })
    .mockResolvedValueOnce({ nomenclature: [{ id: 8, name: 'abc2' }], pagination: { current_page: 1, total_pages: 1, total_items: 20 } });

  try {
    await act(async () => render());
    expect(request).not.toHaveBeenCalled();
    await act(async () => { store.dispatch({ type: 'grant' }); });
    const remove = Array.from(container.querySelectorAll('button')).find((button) => button.textContent === 'Удалить вид имущества');
    expect(remove).toBeDefined();
    const historyLength = window.history.length;
    await act(async () => remove!.click());
    expect(window.history.length).toBe(historyLength);
    expect(window.location.search).toBe('?search=abc&sort=name&direction=ASC');
    await act(async () => render());
    expect(container.textContent).toContain('abc2');
    const page = (n: number) => base + '?page=' + n + '&page_size=20&search=abc&sort=name&direction=ASC';
    expect(request.mock.calls.map(([url]) => url)).toEqual([
      '/spa/api/inventory/categories', page(2), base + '/7', page(2), page(1),
    ]);
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});
