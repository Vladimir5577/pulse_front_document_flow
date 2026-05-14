import { apiFetch } from '@/lib/api';
import { AnalyticsDashboardData } from '@/types/features/analytics';
import type { AppDispatch, RootState } from '../store';
import { dashboardDataFetch, dashboardDataFetched, dashboardDataFetchError } from './analyticsSlice';
import { i18n, i18nGetValueByKey } from '@/lib/localization';

interface DashboardDataParams {
  orgId?: number;
  scale?: string;
}

const DEFAULT_ORG_ID = 0;
const DEFAULT_SCALE = 'week';

export const fetchDashboardData = (params: DashboardDataParams = {}) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(dashboardDataFetch());

      const orgId = params.orgId ?? DEFAULT_ORG_ID;
      const scale = params.scale ?? DEFAULT_SCALE;
      const accessToken = getState().auth.accessToken;
      const query = new URLSearchParams({
        org_id: String(orgId),
        scale,
      });

      const responseData = await apiFetch<AnalyticsDashboardData>(
        `/spa/api/analytics/dashboard/data?${query.toString()}`,
        {
          method: 'GET',
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );

      // TODO: temp convertations BEGIN
      // convertation of branchesBreakdownSeries, add difference
      const mockBranchName = i18n('otherCash');
      const mockBranchValues = responseData.finance.trends.balanceTotal.map((total, i) => {
        const branchesSum = responseData.finance.branchesBreakdownSeries.reduce(
          (sum, branch) => sum + (branch.values[i] ?? 0),
          0,
        );
        return Math.max(0, total - branchesSum);
      });
      const mockBranchCurrentValue = mockBranchValues[mockBranchValues.length - 1] ?? 0;

      responseData.finance.branchesBreakdownSeries.push({
        name: mockBranchName,
        values: mockBranchValues,
      });
      responseData.finance.branchesBreakdown.push({
        name: mockBranchName,
        value: mockBranchCurrentValue,
      });

      // convertation of receivablesBreakdownSeries, add difference
      const receivablesSeries = responseData.finance.receivablesBreakdownSeries as Record<string, number[]>;
      const receivablesBreakdown = responseData.finance.receivablesBreakdown as Record<string, number>;
      const mockReceivableOtherValues = responseData.finance.trends.receivableTotal.map((total, i) => {
        const seriesSum = Object.values(receivablesSeries).reduce(
          (sum, values) => sum + (values[i] ?? 0),
          0,
        );
        return Math.max(0, total - seriesSum);
      });
      const mockReceivableOtherCurrentValue =
        mockReceivableOtherValues[mockReceivableOtherValues.length - 1] ?? 0;

      receivablesSeries.otherPayments = mockReceivableOtherValues;
      receivablesBreakdown.otherPayments = mockReceivableOtherCurrentValue;

      // convertation of payablesBreakdownSeries, add difference
      // (() => {
      //   const receivablesSeries = responseData.finance.payablesBreakdownSeries as Record<string, number[]>;
      //   const receivablesBreakdown = responseData.finance.payablesBreakdown as Record<string, number>;
      //   const mockReceivableOtherValues = responseData.finance.trends.payableTotal.map((total, i) => {
      //     const seriesSum = Object.values(receivablesSeries).reduce(
      //       (sum, values) => sum + (values[i] ?? 0),
      //       0,
      //     );
      //     return Math.max(0, total - seriesSum);
      //   });
      //   const mockReceivableOtherCurrentValue =
      //     mockReceivableOtherValues[mockReceivableOtherValues.length - 1] ?? 0;
      //
      //   receivablesSeries.otherCommon = mockReceivableOtherValues;
      //   receivablesBreakdown.otherCommon = mockReceivableOtherCurrentValue;
      // })();
      // TODO: temp convertations END

      dispatch(dashboardDataFetched(responseData));
      return responseData;
    } catch (e: unknown) {
      if (e instanceof Error) {
        dispatch(dashboardDataFetchError(e.message));
      } else {
        dispatch(dashboardDataFetchError('An unknown error occurred'));
      }
      throw e;
    }
  };
