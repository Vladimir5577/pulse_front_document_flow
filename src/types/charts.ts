/** Chart row: total + optional per-category numeric fields (same keys as `stackSeries[].dataKey`) */
export interface StackedChartDatum {
  label: string;
  value: number | null;
  [key: string]: string | number | null | undefined;
}

export interface StackedChartStackSeries {
  dataKey: string;
  color: string;
  name: string;
}
