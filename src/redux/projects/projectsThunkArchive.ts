import { apiFetch } from '@/lib/api';
import type {
  ArchivedBoardCard,
  BoardArchiveFilters,
  BoardArchivePagination,
} from '@/types/features/projects';
import type { AppDispatch, RootState } from '../store';
import {
  archiveViewFetch,
  archiveViewFetched,
  archiveViewFetchError,
  archiveViewFiltersSet,
  archiveViewPageSet,
} from './projectsSlice';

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
}

function buildArchiveQuery(
  page: number,
  filters: BoardArchiveFilters,
): string {
  const params = new URLSearchParams();
  params.set('page', String(page));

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

    dispatch(archiveViewFetch({ projectId, boardId }));

    try {
      const accessToken = getState().auth.accessToken;
      const query = buildArchiveQuery(page, filters);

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
