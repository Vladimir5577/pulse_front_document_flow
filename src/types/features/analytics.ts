import type { StackedChartDatum, StackedChartStackSeries } from '@/types/charts';

export interface AnalyticsBranchValue {
  name: string;
  value: number;
}

export interface AnalyticsBranchSeriesValue {
  name: string;
  values: number[];
}

export interface AnalyticsDashboardData {
  scale: string;
  labels: string[];
  finance: {
    cashInflow: number[];
    cashOutflow: number[];
    trends: {
      receivableTotal: number[];
      payableTotal: number[];
      balanceTotal: number[];
    };
    kpis: {
      receivableTotal: number;
      payableTotal: number;
      balanceTotal: number;
      debtorCreditorRatio: number;
      balanceCoveragePct: number;
      netPosition: number;
    };
    receivablesBreakdown: {
      populationTkoExport: number;
      legalEntitiesTko: number;
    };
    receivablesBreakdownSeries: {
      populationTkoExport: number[];
      legalEntitiesTko: number[];
    };
    payablesBreakdown: {
      contractorsTkoExport: number;
      landfillsMaintenance: number;
      fuel: number;
      otherGoodsServices: number;
    };
    payablesBreakdownSeries: {
      contractorsTkoExport: number[];
      landfillsMaintenance: number[];
      fuel: number[];
      otherGoodsServices: number[];
    };
    balancesBreakdown: {
      mainAccount: number;
      yasinovatayaUnit: number;
      cardAccount: number;
      headOpenedForBranches: number;
      landfills: number;
      roadService: number;
      branchOpenedAccountsTotal: number;
    };
    branchesBreakdown: AnalyticsBranchValue[];
    branchesBreakdownSeries: AnalyticsBranchSeriesValue[];
  };
  tko: {
    tkoExport: number[];
    fuelConsumption: number[];
  };
  hr: {
    hired: number[];
    terminated: number[];
    staffPlanned: number;
    staffActual: number;
    vacancies: number;
  };
  compare: {
    scale: string;
    selectedYear: number;
    selectedPeriod: number;
    availablePeriods: unknown[];
    rows: unknown[];
  };
}

export interface AnalyticsState {
  dashboardData: AnalyticsDashboardData | null;
  visualData: {
    actualDate: string;
    receivable: {
      /** Поля для KPI-карточки «Дебиторка» на главной `/analytics` */
      kpiCurrent: string;
      kpiChangePercent: string;
      kpiChangeDirection: 'up' | 'down' | 'flat';
      kpiTrend: number[];
      /** Итого по периодам (ось X area-графика): подпись + сумма */
      areaChartPeriodTotals: {
        label: string;
        value: number;
      }[];
      /** Серии стека по категориям для area-графика */
      areaChartCategoryStackSeries: StackedChartStackSeries[];
      /** Точки stacked area: итого + значения по категориям на период */
      areaChartStackedPoints: StackedChartDatum[];
      /** Индекс выбранного периода на area-графике (вертикальная линия, клик) */
      areaChartSelectedPeriodIndex: number;
      /** Срезы для radial по категориям в выбранном периоде */
      radialChartCategorySlices: {
        label: string;
        fill: string;
        value: number;
      }[];
    };
  } | null;
  loading: boolean;
  error: string | null;
}
