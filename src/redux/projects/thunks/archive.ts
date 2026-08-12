import { apiFetch } from '@/lib/api';
import type {
  ArchivedBoardCard,
  BoardArchiveFilters,
  BoardArchiveOrder,
  BoardArchiveOrderBy,
  BoardArchivePagination,
} from '@/types/features/projects';
import type { AppDispatch, RootState } from '../../store';
import {
  archiveViewFetch,
  archiveViewFetched,
  archiveViewFetchError,
  archiveViewFiltersSet,
  archiveViewPageSet,
  archiveViewSortSet,
} from '../slices';

export interface BoardArchiveResponse {
  cards: ArchivedBoardCard[];
  pagination: BoardArchivePagination;
  archivedCount: number;
}

export interface FetchBoardArchiveParams {
  projectId: number;
  boardId: number;
  page?: number;
  filters?: Partial<BoardArchiveFilters>;
  orderBy?: BoardArchiveOrderBy;
  order?: BoardArchiveOrder;
}

function buildArchiveQuery(
  page: number,
  filters: BoardArchiveFilters,
  orderBy: BoardArchiveOrderBy,
  order: BoardArchiveOrder,
): string {
  const params = new URLSearchParams();
  params.set('page', String(page));
  params.set('order_by', orderBy);
  params.set('order', order);

  if (filters.title.trim()) {
    params.set('title', filters.title.trim());
  }
  if (filters.description.trim()) {
    params.set('description', filters.description.trim());
  }
  if (filters.dateFrom) {
    params.set('dateFrom', filters.dateFrom);
  }
  if (filters.dateTo) {
    params.set('dateTo', filters.dateTo);
  }

  return params.toString();
}

/** Загружает архивные карточки доски `GET /spa/api/kanban/projects/{id}/boards/{boardId}/archive`. */
export const fetchBoardArchive = (params: FetchBoardArchiveParams) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<BoardArchiveResponse> => {
    const { projectId, boardId } = params;
    const state = getState().projects.archiveView;
    const page = params.page ?? state.page;
    const filters = {
      ...state.filters,
      ...params.filters,
    };
    const orderBy = params.orderBy ?? state.orderBy;
    const order = params.order ?? state.order;

    dispatch(archiveViewFetch({ projectId, boardId }));

    try {
      const accessToken = getState().auth.accessToken;
      const query = buildArchiveQuery(page, filters, orderBy, order);

      const data = await apiFetch<BoardArchiveResponse>(
        `/spa/api/kanban/projects/${projectId}/boards/${boardId}/archive?${query}`,
        {
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );

      dispatch(archiveViewPageSet(page));
      dispatch(
        archiveViewFetched({
          cards: data.cards,
          pagination: data.pagination,
          archivedCount: data.archivedCount,
        }),
      );

      return data;
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'An unknown error occurred';
      dispatch(archiveViewFetchError({ message }));
      throw e;
    }
  };

export const applyBoardArchiveFilters = (filters: BoardArchiveFilters) =>
  (dispatch: AppDispatch) => {
    dispatch(archiveViewFiltersSet(filters));
  };

export const applyBoardArchiveSort = (orderBy: BoardArchiveOrderBy, order: BoardArchiveOrder) =>
  (dispatch: AppDispatch) => {
    dispatch(archiveViewSortSet({ orderBy, order }));
  };
