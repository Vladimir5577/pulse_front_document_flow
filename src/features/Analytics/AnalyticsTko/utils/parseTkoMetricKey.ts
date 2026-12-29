import { TkoRootMetricKey, type TkoRootMetricKeyValue } from '@/types/features/analyticsTko';

export const TKO_SUMMARY_MAX_LIMIT = 26;

const ROOT_METRIC_KEYS = new Set<string>(Object.values(TkoRootMetricKey));

export type ParsedTkoMetricKey = {
  rootMetricKey: string;
  polygonId?: number;
};

export function parseTkoMetricKey(metricKey: string): ParsedTkoMetricKey {
  if (ROOT_METRIC_KEYS.has(metricKey)) {
    return { rootMetricKey: metricKey };
  }

  const lastUnderscore = metricKey.lastIndexOf('_');
  if (lastUnderscore === -1) {
    return { rootMetricKey: metricKey };
  }

  const suffix = metricKey.slice(lastUnderscore + 1);
  const polygonId = Number(suffix);
  if (!Number.isInteger(polygonId) || polygonId <= 0) {
    return { rootMetricKey: metricKey };
  }

  const rootMetricKey = metricKey.slice(0, lastUnderscore);
  if (ROOT_METRIC_KEYS.has(rootMetricKey)) {
    return { rootMetricKey, polygonId };
  }

  return { rootMetricKey: metricKey };
}

export function isTkoRootMetricKey(metricKey: string): metricKey is TkoRootMetricKeyValue {
  return ROOT_METRIC_KEYS.has(metricKey);
}

export function getTkoKpiHref(metricKey: TkoRootMetricKeyValue): string {
  return `/analytics-tko/${metricKey.replace(/_/g, '-')}`;
}

export function parseTkoKpiSlug(slug: string): TkoRootMetricKeyValue | null {
  const metricKey = slug.replace(/-/g, '_');
  return isTkoRootMetricKey(metricKey) ? metricKey : null;
}

export function isTkoKpiDetailPath(pathname: string): boolean {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  const match = /^\/analytics-tko\/([^/]+)$/.exec(normalized);
  return Boolean(match && parseTkoKpiSlug(match[1]!));
}
