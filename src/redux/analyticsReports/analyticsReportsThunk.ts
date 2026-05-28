import { DEFAULT_PAGE, DEFAULT_PAGE_SIZE } from '@/config';
import { apiFetch } from '@/lib/api';
import type {
  AnalyticsReportsListApiResponse,
  AnalyticsReportTypeValue,
} from '@/types/features/analyticsReports';
import type { AppDispatch, RootState } from '../store';
import {
  reportsListFetch,
  reportsListFetched,
  reportsListFetchError,
} from './analyticsReportsSlice';

export interface FetchAnalyticsReportsListParams {
  orgId?: number;
  type?: AnalyticsReportTypeValue;
  page?: number;
  pageSize?: number;
}

const DEFAULT_ORG_ID = 0;

export const fetchAnalyticsReportsListData = (params: FetchAnalyticsReportsListParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(reportsListFetch());

      const state = getState().analyticsReports;
      const type = params.type ?? state.reportType;
      const page = params.page ?? state.page ?? DEFAULT_PAGE;
      const pageSize = params.pageSize ?? state.pageSize ?? DEFAULT_PAGE_SIZE;
      const orgId = params.orgId ?? DEFAULT_ORG_ID;
      const accessToken = getState().auth.accessToken;
      const query = new URLSearchParams({
        org_id: String(orgId),
        page: String(page),
        per_page: String(pageSize),
      });

      const responseData = await apiFetch<AnalyticsReportsListApiResponse>(
        `/spa/api/analytics/${type}/reports/list?${query.toString()}`,
        {
          method: 'GET',
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );

      dispatch(
        reportsListFetched({
          response: responseData,
          page,
          pageSize,
        }),
      );
      return responseData;
    } catch (e: unknown) {
      if (e instanceof Error) {
        dispatch(reportsListFetchError(e.message));
      } else {
        dispatch(reportsListFetchError('An unknown error occurred'));
      }
      throw e;
    }
  };
