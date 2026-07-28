import { DEFAULT_PAGE, DEFAULT_PAGE_SIZE } from '@/config';
import { inventoryUrl } from '@/features/Inventory/inventoryApi';
import { apiFetch } from '@/lib/api';
import type {
  InventoryGroupBy,
  InventoryPagination,
  InventoryStockRow,
} from '@/types/features/inventory';
import type { AppDispatch, RootState } from '../store';
import {
  inventoryMyStockFetch,
  inventoryMyStockFetched,
  inventoryMyStockFetchError,
  inventoryStockFetch,
  inventoryStockFetched,
  inventoryStockFetchError,
} from './inventoryStockSlice';

export interface FetchInventoryStockParams {
  page?: number;
  search?: string;
  categoryId?: string;
  warehouseId?: string;
  groupBy?: InventoryGroupBy;
}

interface InventoryStockListResponse {
  stock?: InventoryStockRow[];
  pagination?: InventoryPagination;
}

function authHeaders(state: RootState): HeadersInit {
  return { Authorization: `Bearer ${state.auth.accessToken}` };
}

export const fetchInventoryStock = (params: FetchInventoryStockParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(inventoryStockFetch());

      const state = getState();
      const stockState = state.inventoryStock;
      const page = params.page ?? stockState.page ?? DEFAULT_PAGE;
      const search = params.search ?? stockState.search ?? '';
      const categoryId = params.categoryId ?? stockState.categoryId;
      const warehouseId = params.warehouseId ?? stockState.warehouseId;
      const groupBy = params.groupBy ?? stockState.groupBy;

      const query = new URLSearchParams({
        page: String(page),
        page_size: String(DEFAULT_PAGE_SIZE),
      });
      // Пустое значение — детальные строки. Слать `group_by=` нельзя: бэкенд сверяет
      // параметр со списком разрезов, и пустая строка просто не совпадёт ни с одним,
      // но лишний параметр в URL путает при разборе логов.
      if (groupBy !== '') {
        query.set('group_by', groupBy);
      }
      if (search.trim() !== '') {
        query.set('search', search.trim());
      }
      if (categoryId !== '') {
        query.set('category_id', categoryId);
      }
      if (warehouseId !== '') {
        query.set('warehouse_id', warehouseId);
      }

      const responseData = await apiFetch<InventoryStockListResponse>(
        inventoryUrl('/stock', query),
        {
          method: 'GET',
          credentials: 'include',
          headers: authHeaders(state),
        },
      );

      dispatch(
        inventoryStockFetched({
          rows: Array.isArray(responseData.stock) ? responseData.stock : [],
          pagination: responseData.pagination ?? null,
          search: search.trim(),
          categoryId,
          warehouseId,
          groupBy,
          page,
        }),
      );
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'An unknown error occurred';
      dispatch(inventoryStockFetchError(message));
      throw e;
    }
  };

/** «Моё имущество»: свёрнутые остатки текущего пользователя (без пагинации и разрезов). */
export const fetchInventoryMyStock = () =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(inventoryMyStockFetch());

      const responseData = await apiFetch<InventoryStockListResponse>(
        inventoryUrl('/stock/my'),
        {
          method: 'GET',
          credentials: 'include',
          headers: authHeaders(getState()),
        },
      );

      dispatch(
        inventoryMyStockFetched(Array.isArray(responseData.stock) ? responseData.stock : []),
      );
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'An unknown error occurred';
      dispatch(inventoryMyStockFetchError(message));
      throw e;
    }
  };
