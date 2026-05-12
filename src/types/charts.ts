
export interface StackedChartData {
  value: number;
  label: string;
}

/** Chart row: total + optional per-category numeric fields (same keys as `stackSeries[].dataKey`) */
export interface StackedChartDatum {
  label: string;
  value: number;
  [key: string]: string | number | undefined;
}

export interface StackedChartStackSeries {
  dataKey: string;
  color: string;
  name: string;
}