import { DEFAULT_INVENTORY_PAGE_SIZE, INVENTORY_NO_CATEGORY } from '@/features/Inventory/constants';
import { apiFetch } from '@/lib/api';
import { downloadAuthedFile } from '@/lib/download';
import type {
  InventoryAccess,
  InventoryAccessApiResponse,
  InventoryCategory,
  InventoryFilters,
  InventoryHistoryEntry,
  InventoryItem,
  InventoryItemPayload,
  InventoryItemStatus,
  InventoryListApiResponse,
  InventoryMyItemsApiResponse,
  InventoryNomenclature,
  InventoryNomenclatureListApiResponse,
  InventoryOrganizationOption,
  InventorySort,
  InventoryUpd,
  InventoryUpdDetailApiResponse,
  InventoryUpdFile,
  InventoryUpdFilters,
  InventoryUpdListApiResponse,
  InventoryUpdPayload,
} from '@/types/features/inventory';

import type { AppDispatch, RootState } from '../store';
import {
  inventoryAccessFetch,
  inventoryAccessFetchError,
  inventoryAccessFetched,
  inventoryAction,
  inventoryActionDone,
  inventoryActionError,
  inventoryCategoriesFetch,
  inventoryCategoriesFetchError,
  inventoryCategoriesFetched,
  inventoryDetailFetch,
  inventoryDetailFetchError,
  inventoryDetailFetched,
  inventoryHistoryFetch,
  inventoryHistoryFetchError,
  inventoryHistoryFetched,
  inventoryListFetch,
  inventoryListFetchError,
  inventoryListFetched,
  inventoryMyItemsFetch,
  inventoryMyItemsFetchError,
  inventoryMyItemsFetched,
  inventoryNomenclatureFetch,
  inventoryNomenclatureFetchError,
  inventoryNomenclatureFetched,
  inventoryNomenclatureOptionsFetch,
  inventoryNomenclatureOptionsFetchError,
  inventoryNomenclatureOptionsFetched,
  inventoryNomenclatureOptionPrepended,
  inventoryOrganizationsFetch,
  inventoryOrganizationsFetchError,
  inventoryOrganizationsFetched,
  inventorySave,
  inventorySaveError,
  inventorySaved,
  inventoryUpdDetailFetch,
  inventoryUpdDetailFetched,
  inventoryUpdDetailFetchError,
  inventoryUpdFileBusy,
  inventoryUpdListFetch,
  inventoryUpdListFetched,
  inventoryUpdListFetchError,
  inventoryUpdOptionsFetch,
  inventoryUpdOptionsFetched,
  inventoryUpdOptionsFetchError,
  invalidateInventoryUpdOptions,
} from './inventorySlice';

const BASE = '/spa/api/inventory';

const authHeaders = (accessToken: string | null): HeadersInit => ({
  Authorization: `Bearer ${accessToken}`,
});

const jsonHeaders = (accessToken: string | null): HeadersInit => ({
  ...authHeaders(accessToken),
  'Content-Type': 'application/json',
});

const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : 'Не удалось выполнить запрос';

/**
 * Фильтры UI переводятся в серверные параметры: «Без категории» и режим владельца
 * на бэкенде — отдельные булевы флаги, в интерфейсе они схлопнуты в селекты.
 */
export const buildInventoryListQuery = (
  page: number,
  pageSize: number,
  filters: InventoryFilters,
  sort: InventorySort,
): string => {
  const query = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
    sort: sort.column,
    direction: sort.direction,
  });

  if (filters.search.trim()) query.set('search', filters.search.trim());
  if (filters.organizationId) query.set('organization_id', filters.organizationId);
  if (filters.categoryId === INVENTORY_NO_CATEGORY) {
    query.set('no_category', '1');
  } else if (filters.categoryId) {
    query.set('category_id', filters.categoryId);
  }
  if (filters.nomenclatureId) query.set('nomenclature_id', filters.nomenclatureId);
  if (filters.updId) query.set('upd_id', filters.updId);
  if (filters.status) query.set('status', filters.status);
  // Как на бэке: unassigned → assignee_fired → assigned_to_id.
  if (filters.ownership === 'unassigned') query.set('unassigned', '1');
  else if (filters.ownership === 'fired') query.set('assignee_fired', '1');
  else if (filters.assignedToId) query.set('assigned_to_id', filters.assignedToId);

  return query.toString();
};

export interface FetchInventoryListParams {
  page?: number;
  pageSize?: number;
  filters?: Partial<InventoryFilters>;
}

// Тот же приём, что в fetchProjectsList/fetchUsersList: без отмены поздний
// ответ по прошлому фильтру или странице затирал актуальный список.
let inventoryListAbort: AbortController | null = null;

export const fetchInventoryList = (params: FetchInventoryListParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    inventoryListAbort?.abort();
    const controller = new AbortController();
    inventoryListAbort = controller;

    try {
      dispatch(inventoryListFetch());

      const state = getState().inventory;
      const page = params.page ?? state.page ?? 1;
      const pageSize = params.pageSize ?? state.pageSize ?? DEFAULT_INVENTORY_PAGE_SIZE;
      const filters = { ...state.filters, ...params.filters };
      const accessToken = getState().auth.accessToken;

      const responseData = await apiFetch<InventoryListApiResponse>(
        `${BASE}/items?${buildInventoryListQuery(page, pageSize, filters, state.sort)}`,
        {
          method: 'GET',
          credentials: 'include',
          headers: authHeaders(accessToken),
          signal: controller.signal,
        },
      );

      dispatch(inventoryListFetched(responseData));
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return;
      }
      dispatch(inventoryListFetchError(errorMessage(error)));
    }
  };

export const fetchInventoryItem = (itemId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    try {
      dispatch(inventoryDetailFetch());
      const accessToken = getState().auth.accessToken;

      const responseData = await apiFetch<{ item: InventoryItem }>(`${BASE}/items/${itemId}`, {
        method: 'GET',
        credentials: 'include',
        headers: authHeaders(accessToken),
      });

      dispatch(inventoryDetailFetched(responseData.item));
    } catch (error) {
      dispatch(inventoryDetailFetchError(errorMessage(error)));
    }
  };

export const fetchInventoryHistory = (itemId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    try {
      dispatch(inventoryHistoryFetch(itemId));
      const accessToken = getState().auth.accessToken;

      const responseData = await apiFetch<{ history: InventoryHistoryEntry[] }>(
        `${BASE}/items/${itemId}/history`,
        { method: 'GET', credentials: 'include', headers: authHeaders(accessToken) },
      );

      dispatch(inventoryHistoryFetched({ itemId, history: responseData.history }));
    } catch {
      dispatch(inventoryHistoryFetchError(itemId));
    }
  };

export const saveInventoryItem = (itemId: number | null, payload: InventoryItemPayload) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<InventoryItem> => {
    try {
      dispatch(inventorySave());
      const accessToken = getState().auth.accessToken;

      const responseData = await apiFetch<{ item: InventoryItem }>(
        itemId === null ? `${BASE}/items` : `${BASE}/items/${itemId}`,
        {
          method: itemId === null ? 'POST' : 'PATCH',
          credentials: 'include',
          headers: jsonHeaders(accessToken),
          body: JSON.stringify(payload),
        },
      );

      dispatch(inventorySaved(responseData.item));
      return responseData.item;
    } catch (error) {
      dispatch(inventorySaveError());
      throw error;
    }
  };

/** Операции над товаром одинаково возвращают товар целиком. */
const itemAction = (itemId: number, action: string, body?: Record<string, unknown>) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<InventoryItem> => {
    try {
      dispatch(inventoryAction());
      const accessToken = getState().auth.accessToken;

      const responseData = await apiFetch<{ item: InventoryItem }>(
        `${BASE}/items/${itemId}/${action}`,
        {
          method: 'POST',
          credentials: 'include',
          headers: jsonHeaders(accessToken),
          body: JSON.stringify(body ?? {}),
        },
      );

      dispatch(inventoryActionDone(responseData.item));
      return responseData.item;
    } catch (error) {
      dispatch(inventoryActionError());
      throw error;
    }
  };

/**
 * Физическое удаление — только ROLE_ADMIN, журнал уходит каскадом.
 * Штатное выбытие — статус written_off, эта ручка для ошибок ввода.
 */
export const deleteInventoryItem = (itemId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    const accessToken = getState().auth.accessToken;
    await apiFetch<{ success: boolean }>(`${BASE}/items/${itemId}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: authHeaders(accessToken),
    });

    // Не ждём список: иначе карточка останется открытой без позиции
    // и эффект догрузит уже удалённую по прямой ссылке.
    void dispatch(fetchInventoryList());
  };

export const assignInventoryItem = (itemId: number, userId: number) =>
  itemAction(itemId, 'assign', { userId });

export const unassignInventoryItem = (itemId: number) => itemAction(itemId, 'unassign');

export const changeInventoryItemStatus = (itemId: number, status: InventoryItemStatus) =>
  itemAction(itemId, 'status', { status });

export const moveInventoryItem = (itemId: number, organizationId: number) =>
  itemAction(itemId, 'move', { organizationId });

/**
 * Смена вида имущества — на месте бывшей смены категории: категория переехала на вид.
 * null не бывает: без вида у позиции не остаётся наименования.
 */
export const changeInventoryItemNomenclature = (itemId: number, nomenclatureId: number) =>
  itemAction(itemId, 'nomenclature', { nomenclatureId });

/** updId = null отвязывает документ, позиция при этом остаётся. */
export const changeInventoryItemUpd = (itemId: number, updId: number | null) =>
  itemAction(itemId, 'upd', { updId });

export const fetchInventoryCategories = (onlyActive = false) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    try {
      dispatch(inventoryCategoriesFetch());
      const accessToken = getState().auth.accessToken;

      const responseData = await apiFetch<{ categories: InventoryCategory[] }>(
        `${BASE}/categories${onlyActive ? '?only_active=1' : ''}`,
        { method: 'GET', credentials: 'include', headers: authHeaders(accessToken) },
      );

      dispatch(inventoryCategoriesFetched(responseData.categories));
    } catch {
      dispatch(inventoryCategoriesFetchError());
    }
  };

/**
 * Без page — весь справочник (селект в карточке позиции).
 * С page — экран справочника: page + page_size, как у /inventory/items.
 */
export const fetchInventoryNomenclature = (page?: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    try {
      dispatch(inventoryNomenclatureFetch());
      const state = getState().inventory;
      const accessToken = getState().auth.accessToken;

      if (page == null) {
        const responseData = await apiFetch<{ nomenclature: InventoryNomenclature[] }>(
          `${BASE}/nomenclature`,
          { method: 'GET', credentials: 'include', headers: authHeaders(accessToken) },
        );
        dispatch(inventoryNomenclatureFetched({ nomenclature: responseData.nomenclature }));
        return;
      }

      const query = new URLSearchParams({
        page: String(page),
        page_size: String(DEFAULT_INVENTORY_PAGE_SIZE),
      });
      if (state.nomenclatureSearch.trim()) query.set('search', state.nomenclatureSearch.trim());
      query.set('sort', state.nomenclatureSort.column);
      query.set('direction', state.nomenclatureSort.direction);

      const responseData = await apiFetch<InventoryNomenclatureListApiResponse>(
        `${BASE}/nomenclature?${query.toString()}`,
        { method: 'GET', credentials: 'include', headers: authHeaders(accessToken) },
      );

      dispatch(inventoryNomenclatureFetched(responseData));
    } catch {
      dispatch(inventoryNomenclatureFetchError());
    }
  };

/** Сколько совпадений показывать в пикере: список должен помещаться на экран. */
const NOMENCLATURE_OPTIONS_LIMIT = 30;

/**
 * Поиск видов для пикера в форме позиции — на каждый набранный запрос.
 *
 * Отдельно от `fetchInventoryNomenclature`: тот кладёт весь справочник в `nomenclature`
 * для админского экрана, а этот — несколько совпадений в `nomenclatureOptions`.
 * Общий кусок стейта означал бы, что набор в пикере затирает админский список.
 */
export const searchInventoryNomenclature = (search: string) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    try {
      dispatch(inventoryNomenclatureOptionsFetch());
      const accessToken = getState().auth.accessToken;

      const query = new URLSearchParams({ limit: String(NOMENCLATURE_OPTIONS_LIMIT) });
      if (search.trim()) query.set('search', search.trim());

      const responseData = await apiFetch<{ nomenclature: InventoryNomenclature[] }>(
        `${BASE}/nomenclature?${query.toString()}`,
        {
          method: 'GET',
          credentials: 'include',
          headers: authHeaders(accessToken),
          // Тост на каждой неудачной букве превратил бы набор в шум: пикер
          // и так покажет «ничего не найдено», а причина уедет в консоль.
          isCustomErrorHandler: true,
        },
      );

      dispatch(inventoryNomenclatureOptionsFetched(responseData.nomenclature));
    } catch {
      dispatch(inventoryNomenclatureOptionsFetchError());
    }
  };

/**
 * Оба справочника меняются редко — грузятся один раз за сессию.
 * Вид имущества обязателен при заведении позиции, а форма открывается со списка,
 * поэтому он нужен везде, где нужны категории, и лежит здесь же.
 * Организации выбираются через OrganizationAssignDialog (общий API, lazy).
 */
export const ensureInventoryReferences = () =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    const state = getState().inventory;

    if (!state.categoriesLoaded && !state.categoriesLoading) {
      await dispatch(fetchInventoryCategories());
    }
    if (!state.nomenclatureLoaded && !state.nomenclatureLoading) {
      await dispatch(fetchInventoryNomenclature());
    }
  };

/** Возвращает сохранённый вид: пикер подставляет только что заведённый сразу. */
export const saveInventoryNomenclature = (
  nomenclatureId: number | null,
  body: Record<string, unknown>,
) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<InventoryNomenclature> => {
    const accessToken = getState().auth.accessToken;
    const responseData = await apiFetch<{ nomenclature: InventoryNomenclature }>(
      nomenclatureId === null ? `${BASE}/nomenclature` : `${BASE}/nomenclature/${nomenclatureId}`,
      {
        method: nomenclatureId === null ? 'POST' : 'PATCH',
        credentials: 'include',
        headers: jsonHeaders(accessToken),
        body: JSON.stringify(body),
      },
    );

    // Справочник целиком не перечитываем (FE-55): экран «Виды имущества» сам
    // перезапрашивает свою страницу после сохранения.
    if (nomenclatureId === null) {
      dispatch(inventoryNomenclatureOptionPrepended(responseData.nomenclature));
    }

    return responseData.nomenclature;
  };

export const deleteInventoryNomenclature = (nomenclatureId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    const accessToken = getState().auth.accessToken;
    await apiFetch<{ success: boolean }>(`${BASE}/nomenclature/${nomenclatureId}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: authHeaders(accessToken),
    });
  };

export const saveInventoryCategory = (categoryId: number | null, body: Record<string, unknown>) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    const accessToken = getState().auth.accessToken;
    await apiFetch<{ category: InventoryCategory }>(
      categoryId === null ? `${BASE}/categories` : `${BASE}/categories/${categoryId}`,
      {
        method: categoryId === null ? 'POST' : 'PATCH',
        credentials: 'include',
        headers: jsonHeaders(accessToken),
        body: JSON.stringify(body),
      },
    );

    await dispatch(fetchInventoryCategories());
  };

export const deleteInventoryCategory = (categoryId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    const accessToken = getState().auth.accessToken;
    await apiFetch<{ success: boolean }>(`${BASE}/categories/${categoryId}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: authHeaders(accessToken),
    });

    await dispatch(fetchInventoryCategories());
  };

export const fetchInventoryOrganizations = () =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    try {
      dispatch(inventoryOrganizationsFetch());
      const accessToken = getState().auth.accessToken;

      const responseData = await apiFetch<{ organizations: InventoryOrganizationOption[] }>(
        `${BASE}/references/organizations`,
        { method: 'GET', credentials: 'include', headers: authHeaders(accessToken) },
      );

      dispatch(inventoryOrganizationsFetched(responseData.organizations));
    } catch {
      dispatch(inventoryOrganizationsFetchError());
    }
  };

export const fetchInventoryAccess = () =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    try {
      dispatch(inventoryAccessFetch());
      const accessToken = getState().auth.accessToken;

      const responseData = await apiFetch<InventoryAccessApiResponse>(`${BASE}/access`, {
        method: 'GET',
        credentials: 'include',
        headers: authHeaders(accessToken),
      });

      dispatch(inventoryAccessFetched(responseData));
    } catch {
      dispatch(inventoryAccessFetchError());
    }
  };

export const createInventoryAccess = (body: {
  userId: number;
  organizationId: number;
  categoryId?: number | null;
}) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    const accessToken = getState().auth.accessToken;
    await apiFetch<{ access: InventoryAccess }>(`${BASE}/access`, {
      method: 'POST',
      credentials: 'include',
      headers: jsonHeaders(accessToken),
      body: JSON.stringify(body),
    });

    await dispatch(fetchInventoryAccess());
  };

/** Меняется только зона ответственности; сотрудник и организация — через отзыв и выдачу. */
export const updateInventoryAccess = (accessId: number, categoryId: number | null) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    const accessToken = getState().auth.accessToken;
    await apiFetch<{ access: InventoryAccess }>(`${BASE}/access/${accessId}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: jsonHeaders(accessToken),
      body: JSON.stringify({ categoryId }),
    });

    await dispatch(fetchInventoryAccess());
  };

export const deleteInventoryAccess = (accessId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    const accessToken = getState().auth.accessToken;
    await apiFetch<{ success: boolean }>(`${BASE}/access/${accessId}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: authHeaders(accessToken),
    });

    await dispatch(fetchInventoryAccess());
  };

export const fetchMyInventoryItems = (page?: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    try {
      dispatch(inventoryMyItemsFetch());

      const state = getState().inventory;
      const nextPage = page ?? state.myItemsPage ?? 1;
      const query = new URLSearchParams({
        page: String(nextPage),
        page_size: String(DEFAULT_INVENTORY_PAGE_SIZE),
      });
      if (state.myItemsSearch.trim()) query.set('search', state.myItemsSearch.trim());

      const accessToken = getState().auth.accessToken;
      const responseData = await apiFetch<InventoryMyItemsApiResponse>(
        `${BASE}/my-items?${query}`,
        { method: 'GET', credentials: 'include', headers: authHeaders(accessToken) },
      );

      dispatch(inventoryMyItemsFetched(responseData));
    } catch (error) {
      dispatch(inventoryMyItemsFetchError(errorMessage(error)));
    }
  };

export const buildInventoryUpdQuery = (page: number, filters: InventoryUpdFilters): string => {
  // page_size шлём явно: страницы считаются на клиенте по этой же константе, а совпадение
  // с умолчанием бэкенда — совпадение, на которое опираться нельзя.
  const query = new URLSearchParams({
    page: String(page),
    page_size: String(DEFAULT_INVENTORY_PAGE_SIZE),
  });

  if (filters.search.trim()) query.set('search', filters.search.trim());
  if (filters.organizationId) query.set('organization_id', filters.organizationId);
  if (filters.dateFrom) query.set('date_from', filters.dateFrom);
  if (filters.dateTo) query.set('date_to', filters.dateTo);

  return query.toString();
};

export const fetchInventoryUpdList = (page?: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    try {
      dispatch(inventoryUpdListFetch());

      const state = getState().inventory;
      const accessToken = getState().auth.accessToken;

      const responseData = await apiFetch<InventoryUpdListApiResponse>(
        `${BASE}/upd?${buildInventoryUpdQuery(page ?? state.updPage ?? 1, state.updFilters)}`,
        { method: 'GET', credentials: 'include', headers: authHeaders(accessToken) },
      );

      dispatch(inventoryUpdListFetched(responseData));
    } catch (error) {
      dispatch(inventoryUpdListFetchError(errorMessage(error)));
    }
  };

/**
 * Документы для пикера в форме позиции — свой набор, не постраничный список экрана.
 *
 * ponytail: берём первую сотню без фильтров и ищем по ней на клиенте. Хватает,
 * пока документов немного; когда перевалит за сотню — нужен серверный поиск
 * в этом же эндпоинте (`search` он уже принимает).
 */
export const ensureInventoryUpdOptions = () =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    const state = getState().inventory;
    if (state.updOptionsLoaded || state.updOptionsLoading) return;

    try {
      dispatch(inventoryUpdOptionsFetch());
      const accessToken = getState().auth.accessToken;

      const responseData = await apiFetch<InventoryUpdListApiResponse>(
        `${BASE}/upd?page=1&page_size=100`,
        { method: 'GET', credentials: 'include', headers: authHeaders(accessToken) },
      );

      dispatch(inventoryUpdOptionsFetched(responseData.upd));
    } catch {
      dispatch(inventoryUpdOptionsFetchError());
    }
  };

export const fetchInventoryUpd = (updId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    try {
      dispatch(inventoryUpdDetailFetch());
      const accessToken = getState().auth.accessToken;

      const responseData = await apiFetch<InventoryUpdDetailApiResponse>(`${BASE}/upd/${updId}`, {
        method: 'GET',
        credentials: 'include',
        headers: authHeaders(accessToken),
      });

      dispatch(inventoryUpdDetailFetched(responseData));
    } catch {
      dispatch(inventoryUpdDetailFetchError());
    }
  };

export const saveInventoryUpd = (updId: number | null, payload: InventoryUpdPayload) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    const accessToken = getState().auth.accessToken;

    await apiFetch<{ upd: InventoryUpd }>(
      updId === null ? `${BASE}/upd` : `${BASE}/upd/${updId}`,
      {
        method: updId === null ? 'POST' : 'PATCH',
        credentials: 'include',
        headers: jsonHeaders(accessToken),
        body: JSON.stringify(payload),
      },
    );

    dispatch(invalidateInventoryUpdOptions());
    await dispatch(fetchInventoryUpdList());
  };

export const deleteInventoryUpd = (updId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    const accessToken = getState().auth.accessToken;

    await apiFetch<{ success: boolean }>(`${BASE}/upd/${updId}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: authHeaders(accessToken),
    });

    dispatch(invalidateInventoryUpdOptions());
    await dispatch(fetchInventoryUpdList());
  };

/**
 * Загрузка идёт multipart: Content-Type не ставим руками, иначе потеряется boundary,
 * который браузер подставляет сам вместе с FormData.
 */
export const uploadInventoryUpdFile = (updId: number, file: File) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    const accessToken = getState().auth.accessToken;
    const form = new FormData();
    form.append('file', file);

    dispatch(inventoryUpdFileBusy(true));
    try {
      await apiFetch<{ file: InventoryUpdFile }>(`${BASE}/upd/${updId}/files`, {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders(accessToken),
        body: form,
      });
    } finally {
      dispatch(inventoryUpdFileBusy(false));
    }
  };

export const deleteInventoryUpdFile = (updId: number, fileId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    const accessToken = getState().auth.accessToken;

    dispatch(inventoryUpdFileBusy(true));
    try {
      await apiFetch<{ success: boolean }>(`${BASE}/upd/${updId}/files/${fileId}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: authHeaders(accessToken),
      });

      await dispatch(fetchInventoryUpd(updId));
    } finally {
      dispatch(inventoryUpdFileBusy(false));
    }
  };

/** Скачивание — общим хелпером: он сам подставит Authorization, ссылкой файл не забрать. */
export const downloadInventoryUpdFile = (updId: number, file: InventoryUpdFile): Promise<void> =>
  downloadAuthedFile(`${BASE}/upd/${updId}/files/${file.id}`, file.filename);

/**
 * Выгрузка в xlsx. Ссылкой её не забрать: браузер не отправит по ней Authorization,
 * поэтому тянем blob через apiFetch и отдаём файл скрытой ссылкой.
 */
export const exportInventoryItems = () =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    const state = getState().inventory;
    const accessToken = getState().auth.accessToken;

    const blob = await apiFetch<Blob>(
      `${BASE}/export/items?${buildInventoryListQuery(1, state.pageSize, state.filters, state.sort)}`,
      {
        method: 'GET',
        credentials: 'include',
        headers: authHeaders(accessToken),
        responseType: 'blob',
      },
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `inventory_${new Date().toISOString().slice(0, 10)}.xlsx`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };
