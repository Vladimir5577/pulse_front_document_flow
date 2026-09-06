import { apiFetch } from '@/lib/api';
import { createLatestRequest, isAbortError } from '@/redux/lib/latestRequest';
import type {
  ContractApplicationDetail,
  ContractApplicationDetailApiResponse,
  ContractApplicationFilters,
  ContractApplicationListApiResponse,
  ContractApplicationUpdatePayload,
} from '@/types/features/contractApplications';

import type { AppDispatch, RootState } from '../store';
import {
  contractApplicationDetailFetch,
  contractApplicationDetailFetched,
  contractApplicationDetailFetchError,
  contractApplicationListFetch,
  contractApplicationListFetched,
  contractApplicationListFetchError,
  contractApplicationUpdate,
  contractApplicationUpdated,
  contractApplicationUpdateError,
} from './contractApplicationsSlice';

export interface FetchContractApplicationListParams {
  page?: number;
  filters?: Partial<ContractApplicationFilters>;
}

const buildListQuery = (
  page: number,
  filters: ContractApplicationFilters,
): string => {
  const query = new URLSearchParams({
    page: String(page),
    sort: 'id',
    order: 'desc',
  });

  if (filters.search.trim()) {
    query.set('search', filters.search.trim());
  }
  if (filters.status) {
    query.set('status', filters.status);
  }
  if (filters.consumerType) {
    query.set('consumerType', filters.consumerType);
  }
  if (filters.dateFrom) {
    query.set('dateFrom', filters.dateFrom);
  }
  if (filters.dateTo) {
    query.set('dateTo', filters.dateTo);
  }

  return query.toString();
};

const latestContractApplicationList = createLatestRequest();

export const fetchContractApplicationList = (
  params: FetchContractApplicationListParams = {},
) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const signal = latestContractApplicationList.next();
    try {
      dispatch(contractApplicationListFetch());

      const state = getState().contractApplications;
      const page = params.page ?? state.page ?? 1;
      const filters = { ...state.filters, ...params.filters };
      const accessToken = getState().auth.accessToken;

      const responseData = await apiFetch<ContractApplicationListApiResponse>(
        `/spa/api/external-api/contract-applications?${buildListQuery(page, filters)}`,
        {
          method: 'GET',
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
          signal,
        },
      );

      if (!latestContractApplicationList.isCurrent(signal)) return responseData;
      dispatch(contractApplicationListFetched(responseData));
      return responseData;
    } catch (e: unknown) {
      if (isAbortError(e)) return;
      // Ошибка устаревшего запроса не должна гасить loading нового.
      if (!latestContractApplicationList.isCurrent(signal)) return;
      dispatch(
        contractApplicationListFetchError(
          e instanceof Error ? e.message : 'An unknown error occurred',
        ),
      );
      throw e;
    }
  };

export const fetchContractApplicationDetail = (applicationId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(contractApplicationDetailFetch());
      const accessToken = getState().auth.accessToken;

      const responseData = await apiFetch<ContractApplicationDetailApiResponse>(
        `/spa/api/external-api/contract-applications/${applicationId}`,
        {
          method: 'GET',
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );

      dispatch(contractApplicationDetailFetched(responseData.data));
      return responseData.data;
    } catch (e: unknown) {
      dispatch(
        contractApplicationDetailFetchError(
          e instanceof Error ? e.message : 'An unknown error occurred',
        ),
      );
      throw e;
    }
  };

export const updateContractApplication = (
  applicationId: number,
  payload: ContractApplicationUpdatePayload,
) =>
  async (
    dispatch: AppDispatch,
    getState: () => RootState,
  ): Promise<ContractApplicationDetail> => {
    dispatch(contractApplicationUpdate());

    try {
      const accessToken = getState().auth.accessToken;
      const responseData = await apiFetch<ContractApplicationDetailApiResponse>(
        `/spa/api/external-api/contract-applications/${applicationId}`,
        {
          method: 'PATCH',
          credentials: 'include',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        },
      );

      dispatch(contractApplicationUpdated(responseData.data));
      return responseData.data;
    } catch (e: unknown) {
      dispatch(
        contractApplicationUpdateError(
          e instanceof Error ? e.message : 'An unknown error occurred',
        ),
      );
      throw e;
    }
  };
