import type { UnknownAction } from '@reduxjs/toolkit';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { usePathname } from 'next/navigation';

import { selectAnalyticsOwner, type createDashboardLoader } from '@/redux/analyticsFilters/createDashboardLoader';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import type { AnalyticsState } from '@/types/features/analytics';

type Overview = Omit<AnalyticsState, 'dashboardData'> & { dashboardData: unknown };

const DETAIL_REUSE_MS = 60_000;

export function useAnalyticsDashboard(
  load: ReturnType<typeof createDashboardLoader>,
  clear: (() => UnknownAction) | ((scope?: 'section') => UnknownAction),
  range: { limit: number; offset: number } | null,
  overview?: Overview,
  loadOverview?: ReturnType<typeof createDashboardLoader>,
) {
  const dispatch = useAppDispatch();
  const pathname = usePathname();
  const owner = useAppSelector(selectAnalyticsOwner);
  const current = useRef<{
    key: string;
    controller: AbortController;
    data?: unknown;
    expiresAt?: number;
  } | null>(null);
  const limit = range?.limit;
  const offset = range?.offset;
  const summary = overview?.overviewData;
  const period = overview?.overviewPeriod;
  const revision = useMemo(() => JSON.stringify([period, summary]), [period, summary]);
  const overviewLoading = overview?.overviewLoading;
  const table = range ? null : overview?.dashboardData;
  const invalid = !range && (!summary || overview?.overviewError || overview?.loading || overview?.error);

  useLayoutEffect(() => {
    return () => {
      dispatch(load.cancel());
      if (loadOverview) dispatch(loadOverview.cancel());
      current.current = null;
      dispatch(clear('section'));
    };
  }, [clear, dispatch, load, loadOverview, owner]);

  const isOverview = range === null;
  useEffect(() => {
    if (isOverview && owner && loadOverview) void dispatch(loadOverview());
  }, [dispatch, isOverview, loadOverview, owner]);

  useLayoutEffect(() => {
    if (limit == null || offset == null) {
      const request = current.current;
      if (request && (invalid || table !== request.data)) {
        if (!request.data && !request.controller.signal.aborted) dispatch(clear());
        request.controller.abort();
        current.current = null;
      }
      return;
    }
    if (!owner) return;
    const key = [limit, offset, revision].join(':');
    const previous = current.current;
    if (previous?.key === key && !overviewLoading &&
        (previous.expiresAt == null || Date.now() < previous.expiresAt)) return;
    previous?.controller.abort();
    dispatch(clear());
    const controller = new AbortController();
    current.current = { key, controller };
    void dispatch(load({ limit, offset, controller })).then((data) => {
      if (current.current?.controller !== controller) return;
      current.current = data === undefined ? null : { key, controller, data, expiresAt: Date.now() + DETAIL_REUSE_MS };
    });
  }, [clear, dispatch, invalid, limit, load, offset, overviewLoading, owner, pathname, revision, table]);
}
