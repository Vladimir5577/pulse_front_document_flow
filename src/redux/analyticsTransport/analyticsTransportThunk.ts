import { createDashboardLoader } from '@/redux/analyticsFilters/createDashboardLoader';
import type { AnalyticsOverviewApiResponse } from '@/types/features/analytics';
import type { AnalyticsTransportReportsApiResponse } from '@/types/features/analyticsTransport';
import {
  transportDashboardDataFetch,
  transportDashboardDataFetched,
  transportDashboardDataFetchError,
  transportOverviewFetch,
  transportOverviewFetched,
  transportOverviewFetchError,
} from './analyticsTransportSlice';

export const fetchTransportDashboardData = createDashboardLoader<AnalyticsTransportReportsApiResponse>(
  '/spa/api/analytics/mechanics/reports',
  transportDashboardDataFetch,
  transportDashboardDataFetched,
  transportDashboardDataFetchError,
);

export const fetchTransportOverview = createDashboardLoader<AnalyticsOverviewApiResponse>(
  '/spa/api/analytics/mechanics/overview',
  transportOverviewFetch,
  transportOverviewFetched,
  transportOverviewFetchError,
);
