import { toast } from '@/components/Toast';
import { DEFAULT_PAGE, DEFAULT_PAGE_SIZE } from '@/config';
import {
  INVENTORY_DOCUMENTS_PATH,
  inventoryAttachmentPath,
  inventoryDocumentAttachmentsPath,
  inventoryDocumentPath,
  inventoryDocumentPostPath,
  inventoryDocumentReversePath,
  inventoryErrorMessage,
  inventoryPostWarningMessage,
  inventoryUrl,
} from '@/features/Inventory/inventoryApi';
import { apiFetch } from '@/lib/api';
import type { RootState } from '@/redux/store';
import type {
  InventoryDocument,
  InventoryDocumentDetail,
  InventoryDocumentFile,
  InventoryDocumentFilters,
  InventoryDocumentInput,
  InventoryPagination,
  InventoryPostWarning,
} from '@/types/features/inventory';
import type { AppDispatch } from '../store';
import {
  inventoryDocumentCurrentFetch,
  inventoryDocumentCurrentFetched,
  inventoryDocumentCurrentFetchError,
  inventoryDocumentPostingStart,
  inventoryDocumentPostingStop,
  inventoryDocumentsFetch,
  inventoryDocumentsFetched,
  inventoryDocumentsFetchError,
  type InventoryDocumentsRootState,
} from './inventoryDocumentsSlice';

export interface FetchInventoryDocumentsParams {
  page?: number;
  filters?: Partial<InventoryDocumentFilters>;
}

interface InventoryDocumentsListResponse {
  documents?: InventoryDocument[];
  pagination?: InventoryPagination;
}

function authHeaders(state: RootState): HeadersInit {
  return { Authorization: `Bearer ${state.auth.accessToken}` };
}

function documentsState(state: RootState) {
  return (state as InventoryDocumentsRootState).inventoryDocuments;
}

/** Показывает человеческую ошибку по коду SpaApiError и пробрасывает её дальше. */
function toastInventoryError(e: unknown): never {
  toast.error(inventoryErrorMessage(e));
  throw e;
}

export const fetchInventoryDocuments = (params: FetchInventoryDocumentsParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(inventoryDocumentsFetch());

      const state = getState();
      const current = documentsState(state);
      const page = params.page ?? current.page ?? DEFAULT_PAGE;
      const filters: InventoryDocumentFilters = { ...current.filters, ...params.filters };

      const query = new URLSearchParams({
        page: String(page),
        page_size: String(DEFAULT_PAGE_SIZE),
      });
      if (filters.type !== '') {
        query.set('type', filters.type);
      }
      if (filters.status !== '') {
        query.set('status', filters.status);
      }
      if (filters.dateFrom !== '') {
        query.set('date_from', filters.dateFrom);
      }
      if (filters.dateTo !== '') {
        query.set('date_to', filters.dateTo);
      }
      if (filters.search.trim() !== '') {
        query.set('search', filters.search.trim());
      }

      const responseData = await apiFetch<InventoryDocumentsListResponse>(
        inventoryUrl(INVENTORY_DOCUMENTS_PATH, query),
        {
          method: 'GET',
          credentials: 'include',
          headers: authHeaders(state),
        },
      );

      dispatch(
        inventoryDocumentsFetched({
          items: Array.isArray(responseData.documents) ? responseData.documents : [],
          pagination: responseData.pagination ?? null,
          filters: { ...filters, search: filters.search.trim() },
          page,
        }),
      );
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'An unknown error occurred';
      dispatch(inventoryDocumentsFetchError(message));
      throw e;
    }
  };

/** Карточка документа со строками и файлами. */
export const fetchInventoryDocument = (id: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(inventoryDocumentCurrentFetch());

      // Одиночные ответы приходят в конверте: {document: {...}} — см. контракт,
      // раздел «Формат ответов». apiFetch<T> приводит тип без проверки, поэтому
      // забытый разворот не ловится типами и виден только пустой карточкой.
      const { document } = await apiFetch<{ document: InventoryDocumentDetail }>(
        inventoryUrl(inventoryDocumentPath(id)),
        {
          method: 'GET',
          credentials: 'include',
          headers: authHeaders(getState()),
        },
      );

      dispatch(inventoryDocumentCurrentFetched(document));
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'An unknown error occurred';
      dispatch(inventoryDocumentCurrentFetchError(message));
      throw e;
    }
  };

/** Создание черновика. Возвращает созданный документ (для открытия карточки и загрузки сканов). */
export const createInventoryDocument = (input: InventoryDocumentInput) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<InventoryDocumentDetail> => {
    try {
      const { document } = await apiFetch<{ document: InventoryDocumentDetail }>(
        inventoryUrl(INVENTORY_DOCUMENTS_PATH),
        {
          method: 'POST',
          credentials: 'include',
          headers: { ...authHeaders(getState()), 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
          isCustomErrorHandler: true,
        },
      );

      return document;
    } catch (e: unknown) {
      return toastInventoryError(e);
    }
  };

/** Правка черновика; переданный `lines` заменяет строки целиком. */
export const updateInventoryDocument = (id: number, input: InventoryDocumentInput) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<InventoryDocumentDetail> => {
    try {
      const { document } = await apiFetch<{ document: InventoryDocumentDetail }>(
        inventoryUrl(inventoryDocumentPath(id)),
        {
          method: 'PATCH',
          credentials: 'include',
          headers: { ...authHeaders(getState()), 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
          isCustomErrorHandler: true,
        },
      );

      return document;
    } catch (e: unknown) {
      return toastInventoryError(e);
    }
  };

/** Удаление черновика; после успеха обновляет реестр. */
export const deleteInventoryDocument = (id: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      await apiFetch(inventoryUrl(inventoryDocumentPath(id)), {
        method: 'DELETE',
        credentials: 'include',
        headers: authHeaders(getState()),
        isCustomErrorHandler: true,
      });
      toast.success('Черновик удалён');
      await dispatch(fetchInventoryDocuments());
    } catch (e: unknown) {
      toastInventoryError(e);
    }
  };

/** Проведение черновика; после успеха перечитывает карточку и реестр. */
export const postInventoryDocument = (id: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    dispatch(inventoryDocumentPostingStart());
    try {
      const { warnings } = await apiFetch<{
        document: InventoryDocumentDetail;
        warnings?: InventoryPostWarning[];
      }>(inventoryUrl(inventoryDocumentPostPath(id)), {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders(getState()),
        isCustomErrorHandler: true,
      });
      toast.success('Документ проведён');

      // Предупреждения — не отказ: документ уже в учёте. Показываем отдельными тостами
      // после успешного, чтобы человек не решил, что операция не прошла, и не повторил её.
      for (const warning of warnings ?? []) {
        toast.warning(inventoryPostWarningMessage(warning));
      }

      await dispatch(fetchInventoryDocument(id));
      await dispatch(fetchInventoryDocuments());
    } catch (e: unknown) {
      toastInventoryError(e);
    } finally {
      dispatch(inventoryDocumentPostingStop());
    }
  };

/** Сторнирование проведённого документа; после успеха перечитывает карточку и реестр. */
export const reverseInventoryDocument = (id: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    dispatch(inventoryDocumentPostingStart());
    try {
      await apiFetch(inventoryUrl(inventoryDocumentReversePath(id)), {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders(getState()),
        isCustomErrorHandler: true,
      });
      toast.success('Документ сторнирован');
      await dispatch(fetchInventoryDocument(id));
      await dispatch(fetchInventoryDocuments());
    } catch (e: unknown) {
      toastInventoryError(e);
    } finally {
      dispatch(inventoryDocumentPostingStop());
    }
  };

/** Загрузка скана черновика (multipart, поле `file`). После успеха перечитывает карточку. */
export const uploadInventoryDocumentAttachment = (documentId: number, file: File) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<InventoryDocumentFile> => {
    const formData = new FormData();
    formData.append('file', file);

    try {
      const { file: uploaded } = await apiFetch<{ file: InventoryDocumentFile }>(
        inventoryUrl(inventoryDocumentAttachmentsPath(documentId)),
        {
          method: 'POST',
          credentials: 'include',
          headers: authHeaders(getState()),
          body: formData,
          isCustomErrorHandler: true,
        },
      );

      return uploaded;
    } catch (e: unknown) {
      return toastInventoryError(e);
    }
  };

/** Удаление скана черновика; после успеха перечитывает карточку. */
export const deleteInventoryAttachment = (documentId: number, fileId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      await apiFetch(inventoryUrl(inventoryAttachmentPath(fileId)), {
        method: 'DELETE',
        credentials: 'include',
        headers: authHeaders(getState()),
        isCustomErrorHandler: true,
      });
      toast.success('Скан удалён');
      await dispatch(fetchInventoryDocument(documentId));
      await dispatch(fetchInventoryDocuments());
    } catch (e: unknown) {
      toastInventoryError(e);
    }
  };
