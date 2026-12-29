import { createDashboardLoader } from '@/redux/analyticsFilters/createDashboardLoader';
import type { AnalyticsOverviewApiResponse } from '@/types/features/analytics';
import type { AnalyticsCitizenAppealsReportsApiResponse } from '@/types/features/analyticsAppeals';
import {
  appealsDashboardDataFetch,
  appealsDashboardDataFetched,
  appealsDashboardDataFetchError,
  appealsOverviewFetch,
  appealsOverviewFetched,
  appealsOverviewFetchError,
} from './analyticsAppealsSlice';

export const fetchAppealsDashboardData = createDashboardLoader<AnalyticsCitizenAppealsReportsApiResponse>(
  '/spa/api/analytics/citizen-appeals/reports',
  appealsDashboardDataFetch,
  appealsDashboardDataFetched,
  appealsDashboardDataFetchError,
);

export const fetchAppealsOverview = createDashboardLoader<AnalyticsOverviewApiResponse>(
  '/spa/api/analytics/citizen-appeals/overview',
  appealsOverviewFetch,
  appealsOverviewFetched,
  appealsOverviewFetchError,
);
