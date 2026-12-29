import { createDashboardLoader } from '@/redux/analyticsFilters/createDashboardLoader';
import type { AnalyticsOverviewApiResponse } from '@/types/features/analytics';
import type { AnalyticsClientsDepartmentReportsApiResponse } from '@/types/features/analyticsClientsDepartment';
import {
  clientsDepartmentDashboardDataFetch,
  clientsDepartmentDashboardDataFetched,
  clientsDepartmentDashboardDataFetchError,
  clientsDepartmentOverviewFetch,
  clientsDepartmentOverviewFetched,
  clientsDepartmentOverviewFetchError,
} from './analyticsClientsDepartmentSlice';

export const fetchClientsDepartmentDashboardData = createDashboardLoader<AnalyticsClientsDepartmentReportsApiResponse>(
  '/spa/api/analytics/clients-department/reports',
  clientsDepartmentDashboardDataFetch,
  clientsDepartmentDashboardDataFetched,
  clientsDepartmentDashboardDataFetchError,
);

export const fetchClientsDepartmentOverview = createDashboardLoader<AnalyticsOverviewApiResponse>(
  '/spa/api/analytics/clients-department/overview',
  clientsDepartmentOverviewFetch,
  clientsDepartmentOverviewFetched,
  clientsDepartmentOverviewFetchError,
);
