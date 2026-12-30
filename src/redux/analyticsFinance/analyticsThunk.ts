import { createDashboardLoader } from '@/redux/analyticsFilters/createDashboardLoader';
import type {
  AnalyticsOverviewApiResponse,
  FinanceReportsApiResponse,
} from '@/types/features/analytics';
import {
  dashboardDataFetch,
  dashboardDataFetched,
  dashboardDataFetchError,
  financeOverviewFetch,
  financeOverviewFetched,
  financeOverviewFetchError,
} from './analyticsSlice';

export const fetchDashboardData = createDashboardLoader<FinanceReportsApiResponse>(
  '/spa/api/analytics/finance/reports',
  dashboardDataFetch,
  dashboardDataFetched,
  dashboardDataFetchError,
);

export const fetchFinanceOverview = createDashboardLoader<AnalyticsOverviewApiResponse>(
  '/spa/api/analytics/finance/overview',
  financeOverviewFetch,
  financeOverviewFetched,
  financeOverviewFetchError,
);
