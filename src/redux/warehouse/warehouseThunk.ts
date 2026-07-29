import {
  WAREHOUSE_CREDENTIALS_PATH,
  WAREHOUSE_CREDENTIALS_TO_ROTATE_PATH,
  WAREHOUSE_HOLDINGS_PATH,
  WAREHOUSE_ITEMS_PATH,
  WAREHOUSE_LOSSES_PATH,
  WAREHOUSE_LOSSES_XLSX_PATH,
  WAREHOUSE_ROOMS_PATH,
  WAREHOUSE_SUMMARY_PATH,
  WAREHOUSE_WAREHOUSES_PATH,
  warehouseCredentialPath,
  warehouseCredentialRevealPath,
  warehouseHoldingPath,
  warehouseItemPath,
  warehouseUrl,
  warehouseWarehousePath,
} from '@/features/Warehouse/warehouseApi';
import { WAREHOUSE_PAGE_SIZE, WAREHOUSE_TAB_HOLDER_TYPE } from '@/features/Warehouse/constants';
import { apiFetch } from '@/lib/api';
import { downloadAuthedFile } from '@/lib/download';
import type {
  WarehouseCredential,
  WarehouseCredentialDeleteResult,
  WarehouseCredentialInput,
  WarehouseCredentialPatch,
  WarehouseFilters,
  WarehouseHolding,
  WarehouseHoldingPatch,
  WarehouseItem,
  WarehouseItemDetail,
  WarehouseItemFilters,
  WarehouseItemPatch,
  WarehouseLossRow,
  WarehousePagination,
  WarehouseStorage,
  WarehouseStorageInput,
  WarehouseStoragePatch,
  WarehouseSummaryFilters,
  WarehouseSummaryRow,
  WarehouseToRotateRow,
} from '@/types/features/warehouse';
import type { AppDispatch, RootState } from '../store';
import {
  warehouseCredentialRemoved,
  warehouseCredentialSaved,
  warehouseCredentialsFetch,
  warehouseCredentialsFetched,
  warehouseCredentialsFetchError,
  warehouseHoldingPatched,
  warehouseHoldingSaveStart,
  warehouseHoldingSaveStop,
  warehouseHoldingsFetch,
  warehouseHoldingsFetched,
  warehouseHoldingsFetchError,
  warehouseItemPatched,
  warehouseItemsFetch,
  warehouseItemsFetched,
  warehouseItemsFetchError,
  warehouseLossesFetch,
  warehouseLossesFetched,
  warehouseLossesFetchError,
  warehouseRoomsFetched,
  warehouseStorageSaved,
  warehouseStoragesFetch,
  warehouseStoragesFetched,
  warehouseStoragesFetchError,
  warehouseSummaryFetch,
  warehouseSummaryFetched,
  warehouseSummaryFetchError,
  warehouseToRotateFetch,
  warehouseToRotateFetched,
  warehouseToRotateFetchError,
} from './warehouseSlice';

function authHeaders(state: RootState): HeadersInit {
  return { Authorization: `Bearer ${state.auth.accessToken}` };
}

function jsonHeaders(state: RootState): HeadersInit {
  return { ...authHeaders(state), 'Content-Type': 'application/json' };
}

/**
 * Общие для холдингов и потерь фильтры.
 * Булевы флаги при `false` не отправляем вовсе: пустой/нулевой параметр разные
 * сервисы читают по-разному, а отсутствие параметра однозначно значит «не фильтруем».
 */
function appendFilterParams(query: URLSearchParams, filters: WarehouseFilters): void {
  const search = filters.search.trim();
  if (search !== '') {
    query.set('search', search);
  }
  if (filters.room !== '') {
    query.set('room', filters.room);
  }
  if (filters.onlyUncounted) {
    query.set('only_uncounted', 'true');
  }
  if (filters.onlyDiff) {
    query.set('only_diff', 'true');
  }
}

interface HoldingsListResponse {
  holdings?: WarehouseHolding[];
  pagination?: WarehousePagination;
}

export interface FetchWarehouseHoldingsParams {
  offset?: number;
}

/** Список холдингов текущей вкладки (`GET /holdings`). */
export const fetchWarehouseHoldings = (params: FetchWarehouseHoldingsParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(warehouseHoldingsFetch());

      const state = getState();
      const { tab, filters } = state.warehouse;
      const offset = params.offset ?? state.warehouse.offset;

      const query = new URLSearchParams({
        limit: String(WAREHOUSE_PAGE_SIZE),
        offset: String(offset),
      });
      const holderType = WAREHOUSE_TAB_HOLDER_TYPE[tab];
      if (holderType !== null) {
        query.set('holder_type', holderType);
      }
      appendFilterParams(query, filters);

      const responseData = await apiFetch<HoldingsListResponse>(
        warehouseUrl(WAREHOUSE_HOLDINGS_PATH, query),
        {
          method: 'GET',
          credentials: 'include',
          headers: authHeaders(state),
        },
      );

      dispatch(
        warehouseHoldingsFetched({
          holdings: Array.isArray(responseData.holdings) ? responseData.holdings : [],
          pagination: responseData.pagination ?? null,
          offset,
        }),
      );
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'An unknown error occurred';
      dispatch(warehouseHoldingsFetchError(message));
      throw e;
    }
  };

/**
 * Правка строки (`PATCH /holdings/{id}`).
 *
 * ⚠ `qtyActual` уходит СТРОКОЙ ровно в том виде, в каком её нормализовал ввод.
 * Приводить к числу нельзя: float испортит `NUMERIC(14,3)` на бэкенде.
 * `qtyActual: null` — осознанный сброс факта обратно в «не считали».
 */
export const patchWarehouseHolding = (holdingId: number, patch: WarehouseHoldingPatch) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<WarehouseHolding | null> => {
    if (Object.keys(patch).length === 0) {
      return null;
    }

    dispatch(warehouseHoldingSaveStart(holdingId));
    try {
      const { holding } = await apiFetch<{ holding: WarehouseHolding }>(
        warehouseUrl(warehouseHoldingPath(holdingId)),
        {
          method: 'PATCH',
          credentials: 'include',
          headers: jsonHeaders(getState()),
          body: JSON.stringify(patch),
        },
      );

      dispatch(warehouseHoldingPatched(holding));
      return holding;
    } finally {
      dispatch(warehouseHoldingSaveStop(holdingId));
    }
  };

/** Справочник кабинетов для фильтра (`GET /rooms` → `{rooms: string[]}`). */
export const fetchWarehouseRooms = () =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const { rooms } = await apiFetch<{ rooms?: string[] }>(
      warehouseUrl(WAREHOUSE_ROOMS_PATH),
      {
        method: 'GET',
        credentials: 'include',
        headers: authHeaders(getState()),
      },
    );

    dispatch(warehouseRoomsFetched(Array.isArray(rooms) ? rooms : []));
  };

interface LossesListResponse {
  losses?: WarehouseLossRow[];
  pagination?: WarehousePagination;
}

export interface FetchWarehouseLossesParams {
  offset?: number;
}

/** Журнал потерь (`GET /reports/losses`). Фильтры обхода применяются и здесь. */
export const fetchWarehouseLosses = (params: FetchWarehouseLossesParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(warehouseLossesFetch());

      const state = getState();
      const offset = params.offset ?? state.warehouse.losses.offset;

      const query = new URLSearchParams({
        limit: String(WAREHOUSE_PAGE_SIZE),
        offset: String(offset),
      });
      appendFilterParams(query, state.warehouse.filters);

      const responseData = await apiFetch<LossesListResponse>(
        warehouseUrl(WAREHOUSE_LOSSES_PATH, query),
        {
          method: 'GET',
          credentials: 'include',
          headers: authHeaders(state),
        },
      );

      dispatch(
        warehouseLossesFetched({
          rows: Array.isArray(responseData.losses) ? responseData.losses : [],
          pagination: responseData.pagination ?? null,
          offset,
        }),
      );
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'An unknown error occurred';
      dispatch(warehouseLossesFetchError(message));
      throw e;
    }
  };

/** Выгрузка журнала потерь в xlsx: качаем blob с Bearer-токеном и отдаём браузеру. */
export const downloadWarehouseLosses = () =>
  async (_dispatch: AppDispatch, getState: () => RootState) => {
    const query = new URLSearchParams();
    appendFilterParams(query, getState().warehouse.filters);

    await downloadAuthedFile(
      warehouseUrl(WAREHOUSE_LOSSES_XLSX_PATH, query),
      'Журнал потерь.xlsx',
    );
  };

/**
 * Доступы к строке (`GET /credentials?holding_id=`).
 * ⚠ В ответе нет секрета — только метаданные и флаг `hasSecret`.
 */
export const fetchWarehouseCredentials = (holdingId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(warehouseCredentialsFetch());

      const { credentials } = await apiFetch<{ credentials?: WarehouseCredential[] }>(
        warehouseUrl(
          WAREHOUSE_CREDENTIALS_PATH,
          new URLSearchParams({ holding_id: String(holdingId) }),
        ),
        {
          method: 'GET',
          credentials: 'include',
          headers: authHeaders(getState()),
        },
      );

      dispatch(warehouseCredentialsFetched(Array.isArray(credentials) ? credentials : []));
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'An unknown error occurred';
      dispatch(warehouseCredentialsFetchError(message));
      throw e;
    }
  };

/**
 * Раскрытие секрета (`POST /credentials/{id}/reveal`).
 *
 * ⚠ Намеренно НЕ thunk: результат нельзя класть в redux. Значение возвращается
 * вызывающему компоненту и живёт только в его локальном состоянии, пока показано.
 * Каждый вызов пишется в аудит на бэкенде. Не логировать.
 */
export async function revealWarehouseCredential(
  accessToken: string,
  credentialId: number,
): Promise<string> {
  const { secret } = await apiFetch<{ secret: string }>(
    warehouseUrl(warehouseCredentialRevealPath(credentialId)),
    {
      method: 'POST',
      credentials: 'include',
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );

  return secret;
}

/**
 * Фильтры каталога.
 *
 * ⚠ Имена параметров — SNAKE_CASE, и это не описка. Тела запросов у сервиса
 * camelCase, а query-параметры читаются как `only_unallocated` / `only_losses`
 * (`internal/handler/handler.go`, `ItemHandler.List`). Отправленный
 * `onlyUnallocated` не даст ошибки — он просто молча не отфильтрует ничего,
 * и экран покажет весь каталог как будто фильтр выключен.
 *
 * Булевы флаги при `false` не отправляем вовсе — то же правило, что и в
 * `appendFilterParams` выше.
 */
function appendItemFilterParams(query: URLSearchParams, filters: WarehouseItemFilters): void {
  const search = filters.search.trim();
  if (search !== '') {
    query.set('search', search);
  }
  if (filters.area !== '') {
    query.set('area', filters.area);
  }
  if (filters.onlyUnallocated) {
    query.set('only_unallocated', 'true');
  }
  if (filters.onlyLosses) {
    query.set('only_losses', 'true');
  }
}

/** Фильтры сводки: ручка принимает только поиск и раздел. */
function appendSummaryFilterParams(
  query: URLSearchParams,
  filters: WarehouseSummaryFilters,
): void {
  const search = filters.search.trim();
  if (search !== '') {
    query.set('search', search);
  }
  if (filters.area !== '') {
    query.set('area', filters.area);
  }
}

interface ItemsListResponse {
  items?: WarehouseItem[];
  pagination?: WarehousePagination;
}

export interface FetchWarehouseItemsParams {
  offset?: number;
}

/** Каталог позиций (`GET /items`). */
export const fetchWarehouseItems = (params: FetchWarehouseItemsParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(warehouseItemsFetch());

      const state = getState();
      const offset = params.offset ?? state.warehouse.items.offset;

      const query = new URLSearchParams({
        limit: String(WAREHOUSE_PAGE_SIZE),
        offset: String(offset),
      });
      appendItemFilterParams(query, state.warehouse.items.filters);

      const responseData = await apiFetch<ItemsListResponse>(
        warehouseUrl(WAREHOUSE_ITEMS_PATH, query),
        {
          method: 'GET',
          credentials: 'include',
          headers: authHeaders(state),
        },
      );

      dispatch(
        warehouseItemsFetched({
          rows: Array.isArray(responseData.items) ? responseData.items : [],
          pagination: responseData.pagination ?? null,
          offset,
        }),
      );
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'An unknown error occurred';
      dispatch(warehouseItemsFetchError(message));
      throw e;
    }
  };

/**
 * Одна позиция вместе со строками закрепления (`GET /items/{id}`).
 *
 * Результат намеренно НЕ кладётся в стор: холдинги этой позиции — не тот же
 * список, что `state.warehouse.holdings` (там срез текущей вкладки обхода),
 * и запись их туда подменила бы рабочий список оператора. Карточка позиции
 * держит ответ в своём локальном состоянии.
 */
export const fetchWarehouseItem = (itemId: number) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<WarehouseItemDetail> => {
    const responseData = await apiFetch<{
      item: WarehouseItem;
      holdings?: WarehouseHolding[];
    }>(warehouseUrl(warehouseItemPath(itemId)), {
      method: 'GET',
      credentials: 'include',
      headers: authHeaders(getState()),
    });

    return {
      item: responseData.item,
      holdings: Array.isArray(responseData.holdings) ? responseData.holdings : [],
    };
  };

/**
 * Правка позиции каталога (`PATCH /items/{id}`).
 *
 * ⚠ Пустой патч не отправляем: бэкенд ответил бы `update_fields_required`,
 * то есть красным тостом на действие, которым ничего и не меняли.
 * ⚠ Очистка поля — ПУСТАЯ СТРОКА, а не `null`; см. `WarehouseItemPatch`.
 */
export const patchWarehouseItem = (itemId: number, patch: WarehouseItemPatch) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<WarehouseItem | null> => {
    if (Object.keys(patch).length === 0) {
      return null;
    }

    const { item } = await apiFetch<{ item: WarehouseItem }>(
      warehouseUrl(warehouseItemPath(itemId)),
      {
        method: 'PATCH',
        credentials: 'include',
        headers: jsonHeaders(getState()),
        body: JSON.stringify(patch),
      },
    );

    dispatch(warehouseItemPatched(item));
    return item;
  };

export interface FetchWarehouseStoragesParams {
  /** Только действующие склады. По умолчанию приходят все, включая закрытые. */
  onlyActive?: boolean;
}

/** Справочник складов (`GET /warehouses`). Пагинации у ручки нет — список целиком. */
export const fetchWarehouseStorages = (params: FetchWarehouseStoragesParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(warehouseStoragesFetch());

      const query = new URLSearchParams();
      // Параметр снова snake_case: `helper.QueryBool(r, "only_active")`.
      if (params.onlyActive) {
        query.set('only_active', 'true');
      }

      const { warehouses } = await apiFetch<{ warehouses?: WarehouseStorage[] }>(
        warehouseUrl(WAREHOUSE_WAREHOUSES_PATH, query),
        {
          method: 'GET',
          credentials: 'include',
          headers: authHeaders(getState()),
        },
      );

      dispatch(warehouseStoragesFetched(Array.isArray(warehouses) ? warehouses : []));
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'An unknown error occurred';
      dispatch(warehouseStoragesFetchError(message));
      throw e;
    }
  };

/**
 * Новый склад (`POST /warehouses`).
 * Имя уникально: на дубликате бэкенд вернёт `warehouse_name_taken`.
 */
export const createWarehouseStorage = (input: WarehouseStorageInput) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<WarehouseStorage> => {
    const { warehouse } = await apiFetch<{ warehouse: WarehouseStorage }>(
      warehouseUrl(WAREHOUSE_WAREHOUSES_PATH),
      {
        method: 'POST',
        credentials: 'include',
        headers: jsonHeaders(getState()),
        body: JSON.stringify(input),
      },
    );

    dispatch(warehouseStorageSaved(warehouse));
    return warehouse;
  };

/**
 * Правка склада (`PATCH /warehouses/{id}`).
 *
 * ⚠ Пустой патч не отправляем — бэкенд ответит `update_fields_required`.
 * ⚠ Про очистку полей и про то, что МОЛ снять нельзя, — см. `WarehouseStoragePatch`.
 */
export const patchWarehouseStorage = (storageId: number, patch: WarehouseStoragePatch) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<WarehouseStorage | null> => {
    if (Object.keys(patch).length === 0) {
      return null;
    }

    const { warehouse } = await apiFetch<{ warehouse: WarehouseStorage }>(
      warehouseUrl(warehouseWarehousePath(storageId)),
      {
        method: 'PATCH',
        credentials: 'include',
        headers: jsonHeaders(getState()),
        body: JSON.stringify(patch),
      },
    );

    dispatch(warehouseStorageSaved(warehouse));
    return warehouse;
  };

interface SummaryListResponse {
  summary?: WarehouseSummaryRow[];
  pagination?: WarehousePagination;
}

export interface FetchWarehouseSummaryParams {
  offset?: number;
}

/** Сводка по позициям (`GET /reports/summary`). */
export const fetchWarehouseSummary = (params: FetchWarehouseSummaryParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(warehouseSummaryFetch());

      const state = getState();
      const offset = params.offset ?? state.warehouse.summary.offset;

      const query = new URLSearchParams({
        limit: String(WAREHOUSE_PAGE_SIZE),
        offset: String(offset),
      });
      appendSummaryFilterParams(query, state.warehouse.summary.filters);

      const responseData = await apiFetch<SummaryListResponse>(
        warehouseUrl(WAREHOUSE_SUMMARY_PATH, query),
        {
          method: 'GET',
          credentials: 'include',
          headers: authHeaders(state),
        },
      );

      dispatch(
        warehouseSummaryFetched({
          rows: Array.isArray(responseData.summary) ? responseData.summary : [],
          pagination: responseData.pagination ?? null,
          offset,
        }),
      );
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'An unknown error occurred';
      dispatch(warehouseSummaryFetchError(message));
      throw e;
    }
  };

export interface FetchWarehouseToRotateParams {
  /** Без него отчёт приходит по всем уволенным сразу. */
  userId?: number;
}

/**
 * «Что менять после увольнения» (`GET /credentials/to-rotate`).
 * Пагинации у ручки нет: представление уже сузило выборку до непроротированных.
 */
export const fetchWarehouseToRotate = (params: FetchWarehouseToRotateParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(warehouseToRotateFetch());

      const query = new URLSearchParams();
      if (params.userId !== undefined) {
        query.set('user_id', String(params.userId));
      }

      const { credentials } = await apiFetch<{ credentials?: WarehouseToRotateRow[] }>(
        warehouseUrl(WAREHOUSE_CREDENTIALS_TO_ROTATE_PATH, query),
        {
          method: 'GET',
          credentials: 'include',
          headers: authHeaders(getState()),
        },
      );

      dispatch(warehouseToRotateFetched(Array.isArray(credentials) ? credentials : []));
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'An unknown error occurred';
      dispatch(warehouseToRotateFetchError(message));
      throw e;
    }
  };

/**
 * Новый доступ (`POST /credentials`).
 *
 * ⚠ `input.secret` уходит в тело запроса и НИКУДА больше. Ни в payload экшена,
 * ни в стор, ни в лог: в стор попадает только ответ бэкенда, где секрета нет
 * по построению (`CredentialResponse` его не содержит, репозиторий не читает
 * шифротекст вовсе). Вызывающая форма обязана очистить своё поле после успеха.
 */
export const createWarehouseCredential = (input: WarehouseCredentialInput) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<WarehouseCredential> => {
    const { credential } = await apiFetch<{ credential: WarehouseCredential }>(
      warehouseUrl(WAREHOUSE_CREDENTIALS_PATH),
      {
        method: 'POST',
        credentials: 'include',
        headers: jsonHeaders(getState()),
        body: JSON.stringify(input),
      },
    );

    dispatch(warehouseCredentialSaved(credential));
    return credential;
  };

/**
 * Правка доступа (`PATCH /credentials/{id}`).
 *
 * ⚠ Секрет — та же оговорка, что и у создания: в стор уходит только ответ.
 * ⚠ Непустой `patch.secret` — это СМЕНА ПАРОЛЯ, то есть ротация: бэкенд
 * проставит `rotatedAt`, и доступ уйдёт из отчёта «что менять после увольнения».
 * Поэтому поле пароля в форме правки должно быть пустым по умолчанию и
 * попадать в патч только когда его действительно заполнили: отправленная
 * «на всякий случай» строка закроет доступ в отчёте, не сменив ничего по сути.
 * ⚠ Затёртый доступ править нельзя — бэкенд ответит `credential_wiped`.
 */
export const patchWarehouseCredential = (
  credentialId: number,
  patch: WarehouseCredentialPatch,
) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<WarehouseCredential | null> => {
    if (Object.keys(patch).length === 0) {
      return null;
    }

    const { credential } = await apiFetch<{ credential: WarehouseCredential }>(
      warehouseUrl(warehouseCredentialPath(credentialId)),
      {
        method: 'PATCH',
        credentials: 'include',
        headers: jsonHeaders(getState()),
        body: JSON.stringify(patch),
      },
    );

    dispatch(warehouseCredentialSaved(credential));
    return credential;
  };

/**
 * Удаление доступа (`DELETE /credentials/{id}`).
 *
 * ⚠ У ручки ДВА разных исхода, и путать их нельзя:
 *  - 204 — доступ действительно удалён, строки больше нет;
 *  - 200 `{wiped: true}` — доступ кто-то СМОТРЕЛ, поэтому запись осталась
 *    надгробием ради журнала просмотров, потеряв только секрет.
 *
 * Во втором случае строку из списка не выбрасываем: доступ существует, и
 * убрать его с экрана значило бы соврать оператору. Перезапрашиваем список,
 * чтобы `hasSecret` и `wipedAt` пришли с сервера, а не были додуманы здесь.
 * Возвращаемый результат нужен экрану, чтобы показать верный текст: «удалён»
 * и «секрет затёрт, запись сохранена» — разные сообщения.
 */
export const deleteWarehouseCredential = (credentialId: number) =>
  async (
    dispatch: AppDispatch,
    getState: () => RootState,
  ): Promise<WarehouseCredentialDeleteResult> => {
    // На 204 apiFetch отдаёт undefined — тела у ответа нет.
    const responseData = await apiFetch<{ wiped?: boolean; message?: string } | undefined>(
      warehouseUrl(warehouseCredentialPath(credentialId)),
      {
        method: 'DELETE',
        credentials: 'include',
        headers: authHeaders(getState()),
      },
    );

    const wiped = responseData?.wiped === true;
    if (!wiped) {
      dispatch(warehouseCredentialRemoved(credentialId));
      return { wiped: false, message: null };
    }

    const holdingId =
      getState().warehouse.detail.credentials.find((row) => row.id === credentialId)?.holdingId ??
      null;
    if (holdingId !== null) {
      await dispatch(fetchWarehouseCredentials(holdingId));
    }

    return { wiped: true, message: responseData?.message ?? null };
  };
