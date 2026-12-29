import { createDashboardLoader } from '@/redux/analyticsFilters/createDashboardLoader';
import type { AnalyticsOverviewApiResponse } from '@/types/features/analytics';
import type { AnalyticsHrReportsApiResponse } from '@/types/features/analyticsEmployees';
import {
  employeesDashboardDataFetch,
  employeesDashboardDataFetched,
  employeesDashboardDataFetchError,
  employeesOverviewFetch,
  employeesOverviewFetched,
  employeesOverviewFetchError,
} from './analyticsEmployeesSlice';

export const fetchEmployeesDashboardData = createDashboardLoader<AnalyticsHrReportsApiResponse>(
  '/spa/api/analytics/hr/reports',
  employeesDashboardDataFetch,
  employeesDashboardDataFetched,
  employeesDashboardDataFetchError,
);

export const fetchEmployeesOverview = createDashboardLoader<AnalyticsOverviewApiResponse>(
  '/spa/api/analytics/hr/overview',
  employeesOverviewFetch,
  employeesOverviewFetched,
  employeesOverviewFetchError,
);
