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

/** Блок визуализации тренда (дебиторка / кредиторка): KPI, area, radial. */
export type FinanceTrendVisualBlock = {
  kpiCurrent: string;
  kpiChangePercent: string;
  kpiChangeDirection: 'up' | 'down' | 'flat';
  kpiTrend: number[];
  areaChartPeriodTotals: {
    label: string;
    value: number;
  }[];
  areaChartCategoryStackSeries: StackedChartStackSeries[];
  areaChartStackedPoints: StackedChartDatum[];
  areaChartSelectedPeriodIndex: number;
  /** Показывать area chart с разбивкой по категориям (stacked). */
  showStacked: boolean;
  /** Выбранный индекс сегмента radial chart (-1 — не выбран). */
  currentSlice: number;
  radialChartCategorySlices: {
    label: string;
    fill: string;
    value: number;
  }[];
};

export interface AnalyticsState {
  dashboardData: AnalyticsDashboardData | null;
  visualData: {
    actualDate: string;
    receivable: FinanceTrendVisualBlock;
    payable: FinanceTrendVisualBlock;
    balances: FinanceTrendVisualBlock;
  } | null;
  loading: boolean;
  error: string | null;
}
