import { DEFAULT_PAGE, DEFAULT_PAGE_SIZE } from '@/config';
import {
  INVENTORY_DICTIONARY_PATHS,
  INVENTORY_DICTIONARY_RESPONSE_KEYS,
  inventoryUrl,
} from '@/features/Inventory/inventoryApi';
import { apiFetch } from '@/lib/api';
import type {
  InventoryDictionaryItemMap,
  InventoryDictionaryKey,
  InventoryPagination,
} from '@/types/features/inventory';
import type { AppDispatch, RootState } from '../store';
import {
  inventoryDictionaryFetch,
  inventoryDictionaryFetched,
  inventoryDictionaryFetchError,
} from './inventoryDictionariesSlice';

export interface FetchInventoryDictionaryParams {
  page?: number;
  search?: string;
  pageSize?: number;
}

type DictionaryListResponse = Record<string, unknown> & {
  pagination?: InventoryPagination;
};

function authHeaders(state: RootState): HeadersInit {
  return { Authorization: `Bearer ${state.auth.accessToken}` };
}

export const fetchInventoryDictionary = <K extends InventoryDictionaryKey>(
  dictionary: K,
  params: FetchInventoryDictionaryParams = {},
) =>
    async (dispatch: AppDispatch, getState: () => RootState) => {
      try {
        dispatch(inventoryDictionaryFetch(dictionary));

        const state = getState();
        const entry = state.inventoryDictionaries[dictionary];
        const page = params.page ?? entry.page ?? DEFAULT_PAGE;
        const search = params.search ?? entry.search ?? '';
        const pageSize = params.pageSize ?? DEFAULT_PAGE_SIZE;

        const query = new URLSearchParams({
          page: String(page),
          page_size: String(pageSize),
        });
        if (search.trim() !== '') {
          query.set('search', search.trim());
        }

        const responseData = await apiFetch<DictionaryListResponse>(
          inventoryUrl(INVENTORY_DICTIONARY_PATHS[dictionary], query),
          {
            method: 'GET',
            credentials: 'include',
            headers: authHeaders(state),
          },
        );

        const rawItems = responseData[INVENTORY_DICTIONARY_RESPONSE_KEYS[dictionary]];
        const items = (Array.isArray(rawItems) ? rawItems : []) as InventoryDictionaryItemMap[K][];

        dispatch(
          inventoryDictionaryFetched({
            dictionary,
            items,
            pagination: responseData.pagination ?? null,
            search: search.trim(),
            page,
          }),
        );

        return items;
      } catch (e: unknown) {
        const message = e instanceof Error ? e.message : 'An unknown error occurred';
        dispatch(inventoryDictionaryFetchError({ dictionary, error: message }));
        throw e;
      }
    };

/** Создание записи справочника; после успеха — перезагрузка текущей страницы списка. */
export const createInventoryDictionaryItem = (
  dictionary: InventoryDictionaryKey,
  payload: Record<string, unknown>,
) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    await apiFetch(inventoryUrl(INVENTORY_DICTIONARY_PATHS[dictionary]), {
      method: 'POST',
      credentials: 'include',
      headers: { ...authHeaders(getState()), 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    await dispatch(fetchInventoryDictionary(dictionary));
  };

/** Обновление записи справочника; после успеха — перезагрузка текущей страницы списка. */
export const updateInventoryDictionaryItem = (
  dictionary: InventoryDictionaryKey,
  id: number,
  payload: Record<string, unknown>,
) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    await apiFetch(inventoryUrl(`${INVENTORY_DICTIONARY_PATHS[dictionary]}/${id}`), {
      method: 'PATCH',
      credentials: 'include',
      headers: { ...authHeaders(getState()), 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    await dispatch(fetchInventoryDictionary(dictionary));
  };

/** Удаление записи справочника; после успеха — перезагрузка текущей страницы списка. */
export const deleteInventoryDictionaryItem = (
  dictionary: InventoryDictionaryKey,
  id: number,
) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    await apiFetch(inventoryUrl(`${INVENTORY_DICTIONARY_PATHS[dictionary]}/${id}`), {
      method: 'DELETE',
      credentials: 'include',
      headers: authHeaders(getState()),
    });
    await dispatch(fetchInventoryDictionary(dictionary));
  };
