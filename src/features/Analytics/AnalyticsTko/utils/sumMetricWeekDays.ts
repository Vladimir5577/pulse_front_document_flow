import type { AnalyticsTkoDay, AnalyticsTkoMetric } from '@/types/features/analyticsTko';

export function sumMetricWeekDays(days: AnalyticsTkoDay[], metric: AnalyticsTkoMetric): string {
  if (metric.type === 'text') {
    const filledDaysCount = days.reduce((count, day) => {
      const raw = day.values[metric.key]?.trim();
      return raw ? count + 1 : count;
    }, 0);

    return filledDaysCount > 0 ? String(filledDaysCount) : '—';
  }

  let sum = 0;
  let hasValue = false;

  for (const day of days) {
    const raw = day.values[metric.key];
    if (!raw) {
      continue;
    }
    const value = Number(raw);
    if (!Number.isFinite(value)) {
      continue;
    }
    sum += value;
    hasValue = true;
  }

  if (!hasValue) {
    return '—';
  }

  return Number.isInteger(sum) ? String(sum) : String(Number(sum.toFixed(2)));
}
