import { apiFetch } from '@/lib/api';
import {
  CitizenAppealsRootMetricKey,
  type AnalyticsCitizenAppealsMetricNode,
  type AnalyticsCitizenAppealsReportsApiResponse,
} from '@/types/features/analyticsAppeals';
import type { AppDispatch, RootState } from '../store';
import {
  appealsDashboardDataFetch,
  appealsDashboardDataFetched,
  appealsDashboardDataFetchError,
} from './analyticsAppealsSlice';

interface AppealsDashboardParams {
  limit?: number;
  offset?: number;
}

function ensureComplaintTotalMetric(
  data: AnalyticsCitizenAppealsReportsApiResponse,
): AnalyticsCitizenAppealsReportsApiResponse {
  const metricKey = CitizenAppealsRootMetricKey.ComplaintTotal;

  return {
    ...data,
    weeks: data.weeks.map((week, weekIndex) => {
      const hasMetric = week.reports.some((node) => node.metric_key === metricKey);
      if (hasMetric) {
        return week;
      }

      return {
        ...week,
        reports: [...week.reports, createFakeComplaintTotalMetric(weekIndex)],
      };
    }),
  };

  function createFakeComplaintTotalMetric(weekIndex: number): AnalyticsCitizenAppealsMetricNode {
    return {
      metric_key: CitizenAppealsRootMetricKey.ComplaintTotal,
      name: 'Жалобы',
      unit: 'шт.',
      valueNumber: 8 - weekIndex * 4,
      valueJSON: null,
      children: [],
    };
  }
}

export const fetchAppealsDashboardData = (params: AppealsDashboardParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(appealsDashboardDataFetch());

      const accessToken = getState().auth.accessToken;
      const query = new URLSearchParams();

      if (params.limit !== undefined) {
        query.set('limit', String(params.limit));
      }
      if (params.offset !== undefined) {
        query.set('offset', String(params.offset));
      }

      const qs = query.toString();
      const responseData = await apiFetch<AnalyticsCitizenAppealsReportsApiResponse>(
        `/spa/api/analytics/citizen-appeals/reports${qs ? `?${qs}` : ''}`,
        {
          method: 'GET',
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );

      const dataWithComplaintTotal = ensureComplaintTotalMetric(responseData);

      dispatch(appealsDashboardDataFetched(dataWithComplaintTotal));
      return dataWithComplaintTotal;
    } catch (e: unknown) {
      if (e instanceof Error) {
        dispatch(appealsDashboardDataFetchError(e.message));
      } else {
        dispatch(appealsDashboardDataFetchError('An unknown error occurred'));
      }
      throw e;
    }
  };
