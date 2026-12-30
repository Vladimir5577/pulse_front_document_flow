import { configureStore, type Middleware } from '@reduxjs/toolkit';
import { act, lazy, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Provider } from 'react-redux';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AnalyticsFullTable } from './components/AnalyticsFullTable';
import Appeals from '@/app/(dashboard)/(analytics)/analytics-appeals/layout';
import Clients from '@/app/(dashboard)/(analytics)/analytics-clients-department/layout';
import Employees from '@/app/(dashboard)/(analytics)/analytics-employees/layout';
import Finance from '@/app/(dashboard)/(analytics)/analytics-finance/layout';
import Tko from '@/app/(dashboard)/(analytics)/analytics-tko/layout';
import Transport from '@/app/(dashboard)/(analytics)/analytics-transport/layout';
import AnalyticsGroupLayout from '@/app/(dashboard)/(analytics)/layout';
import analyticsAppeals from '@/redux/analyticsAppeals/analyticsAppealsSlice';
import { fetchAppealsDashboardData } from '@/redux/analyticsAppeals/analyticsAppealsThunk';
import analyticsClientsDepartment from '@/redux/analyticsClientsDepartment/analyticsClientsDepartmentSlice';
import { fetchClientsDepartmentDashboardData } from '@/redux/analyticsClientsDepartment/analyticsClientsDepartmentThunk';
import analyticsEmployees from '@/redux/analyticsEmployees/analyticsEmployeesSlice';
import { fetchEmployeesDashboardData } from '@/redux/analyticsEmployees/analyticsEmployeesThunk';
import analyticsFilters, { setLimit } from '@/redux/analyticsFilters/analyticsFiltersSlice';
import analytics, {
  financeOverviewFetched, setFinanceOverviewPeriod,
} from '@/redux/analyticsFinance/analyticsSlice';
import { fetchDashboardData } from '@/redux/analyticsFinance/analyticsThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import type { AppDispatch } from '@/redux/store';
import analyticsTko from '@/redux/analyticsTko/analyticsTkoSlice';
import analyticsTransport from '@/redux/analyticsTransport/analyticsTransportSlice';
import { fetchTransportDashboardData } from '@/redux/analyticsTransport/analyticsTransportThunk';

const { request, overviewRequest } = vi.hoisted(() => ({ request: vi.fn(), overviewRequest: vi.fn() }));
vi.mock('@/lib/api', () => ({
  apiFetch: (url: string, options: RequestInit) =>
    url.endsWith('/overview') ? overviewRequest(url, options) : request(url, options),
}));
vi.mock('next/navigation', () => ({
  usePathname: () => window.location.pathname,
  useSearchParams: () => new URLSearchParams(window.location.search),
}));
vi.mock('@/features/Analytics/components/AnalyticsHeader', () => ({ default: () => null }));
vi.mock('@/features/Analytics/components/AnalyticsChartSkeleton', () => ({ AnalyticsChartSkeleton: () => null }));
vi.mock('@/components/BackLink', () => ({ BackLink: () => null }));
vi.mock('@/components/ButtonLink', () => ({
  ButtonLink: ({ onPress, children }: { onPress: () => void; children: ReactNode }) =>
    <button onClick={onPress}>{children}</button>,
}));
vi.mock('./components/TableAnalytics', () => ({
  TableAnalytics: ({ dashboardData }: { dashboardData: { weeks: unknown[] } | null }) =>
    dashboardData ? <div>data:{dashboardData.weeks.length}</div> : null,
}));
vi.mock('@heroui/react', () => ({ Spinner: () => null }));

const clears = vi.fn();
const countClears: Middleware = () => (next) => (action) => {
  if (typeof action === 'object' && action && 'type' in action &&
      /\/clear\w+DashboardData$/.test(String(action.type))) clears();
  return next(action);
};

const initialAuth = { user: { id: 1, roles: ['reader'] }, accessToken: 'test' };

function makeStore() {
  return configureStore({
    reducer: {
      analytics, analyticsAppeals, analyticsClientsDepartment, analyticsEmployees,
      analyticsFilters, analyticsTko, analyticsTransport,
      auth: (state: typeof initialAuth = initialAuth, action) =>
        action.type === 'userChanged' ? { ...state, user: { id: 2, roles: ['reader'] } } :
          action.type === 'rolesChanged' ? { ...state, user: { id: 1, roles: ['manager'] } } : state,
    },
    middleware: (defaults) => defaults().concat(countClears),
  });
}

let root: Root;
let container: HTMLDivElement;
let store: ReturnType<typeof makeStore>;

async function visit(Layout: typeof Finance, url: string, children: ReactNode = 'report') {
  window.history.replaceState(null, '', url);
  await act(async () => {
    root.render(
      <Provider store={store}>
        <AnalyticsGroupLayout><Layout>{children}</Layout></AnalyticsGroupLayout>
      </Provider>,
    );
  });
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  request.mockReset().mockResolvedValue({ weeks: [] });
  overviewRequest.mockReset().mockResolvedValue(null);
  clears.mockClear();
  container = document.createElement('div');
  root = createRoot(container);
  store = makeStore();
});

afterEach(async () => {
  await act(async () => root.unmount());
  vi.unstubAllGlobals();
});

describe('dashboard navigation', () => {
  it.each([
    ['finance', Finance, 'debit', 'credit', 'finance'],
    ['appeals', Appeals, 'appeals', 'calls', 'citizen-appeals'],
    ['employees', Employees, 'staff-fired', 'staff-hired', 'hr'],
    ['transport', Transport, 'fuel-cost', 'lubricants-cost', 'mechanics'],
  ] as const)('shares %s data only within the same range and detail session', async (section, Layout, a, b, endpoint) => {
    const base = '/analytics-' + section;
    await visit(Layout, base + '/' + a + '?limit=6');
    const initialClears = clears.mock.calls.length;
    await visit(Layout, base + '/' + b + '?limit=6');
    expect.soft(request.mock.calls.map(([url]) => url)).toEqual(['/spa/api/analytics/' + endpoint + '/reports?limit=6&offset=0']);
    expect.soft(clears).toHaveBeenCalledTimes(initialClears);
    await visit(Layout, base + '/' + b + '?limit=6&offset=1');
    await visit(Layout, base + '/' + a + '?limit=3&offset=1');
    await visit(Layout, base);
    expect.soft(request).toHaveBeenCalledTimes(3);
    await visit(Layout, base + '/' + b + '?limit=3&offset=1');
    expect(request).toHaveBeenCalledTimes(4);
  });

  it.each([
    ['finance', Finance, 'debit'],
    ['appeals', Appeals, 'appeals'],
    ['employees', Employees, 'staff-fired'],
    ['transport', Transport, 'fuel-cost'],
    ['clients-department', Clients, 'contract-applications'],
    ['tko', Tko, 'garbage-trucks-volume'],
  ] as const)('retains the %s report while the detail page suspends', async (section, Layout, metric) => {
    const base = '/analytics-' + section;
    let ready!: () => void;
    const chunk = new Promise<void>((resolve) => { ready = resolve; });
    const Detail = lazy(async () => {
      await chunk;
      return { default: () => <div>Loaded detail</div> };
    });
    request.mockResolvedValueOnce({ weeks: [] }).mockReturnValue(chunk.then(() => ({ weeks: [] })));
    overviewRequest.mockResolvedValue({ actualDate: '2026-11-01', periods: null, metrics: [] });
    await visit(Layout, base);
    await visit(Layout, base + '/' + metric + '?limit=10', <Detail />);
    expect(container.textContent).not.toContain('Loaded detail');
    await act(async () => ready());
    expect(request).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain('Loaded detail');
  });

  it('keeps the clients overview independent from its only detail route', async () => {
    await visit(Clients, '/analytics-clients-department');
    expect(request).not.toHaveBeenCalled();
    await visit(Clients, '/analytics-clients-department/contract-applications?limit=8');
    await visit(Clients, '/analytics-clients-department/contract-applications?limit=8&offset=1');
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('uses the effective TKO range across summary, KPI and week routes', async () => {
    await visit(Tko, '/analytics-tko');
    await visit(Tko, '/analytics-tko/garbage-trucks-volume?limit=10');
    await visit(Tko, '/analytics-tko/garbage-trucks-weight?limit=10');
    await visit(Tko, '/analytics-tko/week-details');
    await visit(Tko, '/analytics-tko/polygons-details');
    await act(async () => { store.dispatch(setLimit(35)); });
    await visit(Tko, '/analytics-tko/containers-volume?limit=30');
    expect(request.mock.calls.map(([url]) => url)).toEqual([
      '/spa/api/tko/analytics/summary?limit=10&offset=0',
      '/spa/api/tko/analytics/summary?limit=26&offset=0',
    ]);
  });

  it('retries after an error on the next metric and refreshes when permissions change', async () => {
    request.mockRejectedValueOnce(new Error('offline'));
    await visit(Finance, '/analytics-finance/debit');
    expect(store.getState().analytics.error).toBe('offline');
    await visit(Finance, '/analytics-finance/credit');
    expect(store.getState().analytics.error).toBeNull();
    await act(async () => { store.dispatch({ type: 'rolesChanged' }); });
    expect(request).toHaveBeenCalledTimes(3);
  });

  it('shares an in-flight request and ignores a late answer for another range', async () => {
    let resolve!: (value: unknown) => void;
    request.mockReturnValueOnce(new Promise((done) => { resolve = done; }));
    await visit(Finance, '/analytics-finance/debit');
    await visit(Finance, '/analytics-finance/credit');
    expect.soft(request).toHaveBeenCalledTimes(1);
    await visit(Finance, '/analytics-finance/credit?offset=3');
    await act(async () => resolve({ weeks: ['obsolete'] }));
    expect(store.getState().analytics.dashboardData).toEqual({ weeks: [] });
  });

  it('ignores an old overview table after opening a different detail range', async () => {
    let resolve!: (value: unknown) => void;
    request.mockReturnValueOnce(new Promise((done) => { resolve = done; }));
    await visit(Finance, '/analytics-finance');
    let table!: Promise<unknown>;
    await act(async () => {
      table = (store.dispatch as AppDispatch)(fetchDashboardData({ limit: 10, offset: 0 }));
    });
    await visit(Finance, '/analytics-finance/debit?limit=4');
    await act(async () => {
      resolve({ weeks: ['obsolete'] });
      await table;
    });
    expect(store.getState().analytics.dashboardData).toEqual({ weeks: [] });
  });

  it('clears the section on exit and reloads changed data on return', async () => {
    await visit(Finance, '/analytics-finance/debit');
    await visit(Transport, '/analytics-transport/fuel-cost');
    expect(store.getState().analytics.dashboardData).toBeNull();
    request.mockResolvedValueOnce({ weeks: ['updated'] });
    await visit(Finance, '/analytics-finance/debit');
    expect(store.getState().analytics.dashboardData).toEqual({ weeks: ['updated'] });
  });

  it('reuses details after Back only when the refreshed overview is unchanged', async () => {
    const summary = { actualDate: '2026-11-01', periods: null, metrics: [] };
    overviewRequest.mockResolvedValueOnce(summary).mockResolvedValueOnce({ ...summary });
    await visit(Finance, '/analytics-finance');
    await visit(Finance, '/analytics-finance/debit?limit=4');
    await visit(Finance, '/analytics-finance');
    await visit(Finance, '/analytics-finance/credit?limit=4');
    expect(overviewRequest).toHaveBeenCalledTimes(2);
    expect(request).toHaveBeenCalledTimes(1);
    expect(clears).toHaveBeenCalledTimes(1);
  });

  it('revalidates an old detail on navigation even if the overview stays the same', async () => {
    const now = vi.spyOn(Date, 'now').mockReturnValue(1000);
    try {
      overviewRequest.mockResolvedValue({ actualDate: '2026-11-01', periods: null, metrics: [] });
      await visit(Finance, '/analytics-finance');
      await visit(Finance, '/analytics-finance/debit?limit=4');
      now.mockReturnValue(60_999);
      await visit(Finance, '/analytics-finance/credit?limit=4');
      expect(request).toHaveBeenCalledTimes(1);
      request.mockResolvedValueOnce({ weeks: ['corrected'] });
      now.mockReturnValue(61_000);
      await visit(Finance, '/analytics-finance');
      await visit(Finance, '/analytics-finance/debit?limit=4');
      expect(request).toHaveBeenCalledTimes(2);
      expect(store.getState().analytics.dashboardData).toEqual({ weeks: ['corrected'] });
    } finally {
      now.mockRestore();
    }
  });

  it('refreshes after the overview data, period or error changes', async () => {
    const summary = { actualDate: '2026-11-01', periods: null, metrics: [] };
    overviewRequest.mockResolvedValueOnce(summary).mockResolvedValue({ ...summary, actualDate: '2026-11-08' });
    await visit(Finance, '/analytics-finance');
    await visit(Finance, '/analytics-finance/credit?limit=4');
    await visit(Finance, '/analytics-finance');
    await visit(Finance, '/analytics-finance/taxes?limit=4');
    expect.soft(request).toHaveBeenCalledTimes(2);
    await visit(Finance, '/analytics-finance');
    await act(async () => { store.dispatch(setFinanceOverviewPeriod('quarter')); });
    await visit(Finance, '/analytics-finance/debit?limit=4');
    expect.soft(request).toHaveBeenCalledTimes(3);
    overviewRequest.mockRejectedValueOnce(new Error('offline'));
    await visit(Finance, '/analytics-finance');
    expect(store.getState().analytics.overviewError).toBe('offline');
    await visit(Finance, '/analytics-finance/credit?limit=4');
    expect(request).toHaveBeenCalledTimes(4);
  });

  it('does not reuse the explicit full table when returning to a metric', async () => {
    await visit(Finance, '/analytics-finance');
    await act(async () => {
      store.dispatch(financeOverviewFetched({ actualDate: null, periods: null, metrics: [] }));
    });
    await visit(Finance, '/analytics-finance/debit?limit=4');
    await visit(Finance, '/analytics-finance');
    request.mockResolvedValueOnce({ weeks: ['full'] });
    await act(async () => {
      await (store.dispatch as AppDispatch)(fetchDashboardData({ limit: 10, offset: 0 }));
    });
    await visit(Finance, '/analytics-finance/credit?limit=4');
    expect(request).toHaveBeenCalledTimes(3);
    expect(store.getState().analytics.dashboardData).toEqual({ weeks: [] });
  });

  it('stops loading a pending report on Back and rejects late data', async () => {
    let resolve!: (value: unknown) => void;
    request.mockReturnValueOnce(new Promise((done) => { resolve = done; }));
    await visit(Finance, '/analytics-finance/debit');
    await visit(Finance, '/analytics-finance');
    expect.soft(store.getState().analytics.loading).toBe(false);
    await act(async () => resolve({ weeks: ['obsolete'] }));
    expect(store.getState().analytics.dashboardData).toBeNull();
  });

  it.each(['rolesChanged', 'userChanged', 'unmount'])('drops delayed table and overview on %s', async (reason) => {
    let resolve!: (value: unknown) => void;
    const pending = new Promise((done) => { resolve = done; });
    const fresh = { actualDate: '2026-11-02', periods: null, metrics: [] };
    overviewRequest.mockReturnValueOnce(pending).mockResolvedValueOnce(fresh);
    request.mockReturnValueOnce(pending);
    await visit(Finance, '/analytics-finance');
    const dispatch = store.dispatch as AppDispatch;
    await act(async () => {
      void dispatch(fetchDashboardData({ limit: 10, offset: 0 }));
    });
    await act(async () => {
      if (reason === 'unmount') root.render(null);
      else store.dispatch({ type: reason });
    });
    await act(async () => resolve({ weeks: ['private'], metrics: ['private'] }));
    expect(store.getState().analytics).toMatchObject({
      dashboardData: null, overviewData: reason === 'unmount' ? null : fresh, loading: false, overviewLoading: false,
    });
    expect(request).toHaveBeenCalledTimes(1);
    expect(overviewRequest).toHaveBeenCalledTimes(reason === 'unmount' ? 1 : 2);
    expect(overviewRequest.mock.calls[0][1].signal.aborted).toBe(true);
    expect(request.mock.calls[0][1].signal.aborted).toBe(true);
  });

  it('keeps a valid table when toggling and requires a new click after an account switch', async () => {
    const onLoad = vi.fn();
    await act(async () => {
      root.render(
        <Provider store={store}>
          <AnalyticsFullTable title="Table" dashboardData={{ weeks: [], availableWeeks: [] }} loading={false} onLoad={onLoad} />
        </Provider>,
      );
    });
    const toggle = () => act(async () => container.querySelector('button')!.click());
    await toggle();
    await toggle();
    await toggle();
    expect(onLoad).toHaveBeenCalledTimes(1);
    await act(async () => { store.dispatch({ type: 'userChanged' }); });
    expect(container.textContent).not.toContain('data');
    expect(onLoad).toHaveBeenCalledTimes(1);
    await toggle();
    expect(onLoad).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['finance', Finance, 'debit', 'analytics', fetchDashboardData],
    ['appeals', Appeals, 'calls', 'analyticsAppeals', fetchAppealsDashboardData],
    ['employees', Employees, 'staff-fired', 'analyticsEmployees', fetchEmployeesDashboardData],
    ['transport', Transport, 'fuel-cost', 'analyticsTransport', fetchTransportDashboardData],
    ['clients-department', Clients, 'contract-applications', 'analyticsClientsDepartment', fetchClientsDepartmentDashboardData],
  ] as const)('discards %s detail data when the full table fails and retries on reopening', async (section, Layout, metric, slice, load) => {
    function FullTable() {
      const dispatch = useAppDispatch();
      const { dashboardData, loading } = useAppSelector((state) => state[slice]);
      return (
        <AnalyticsFullTable
          title="Table"
          dashboardData={dashboardData}
          loading={loading}
          onLoad={() => void dispatch(load({ limit: 10, offset: 0 }))}
        />
      );
    }

    const base = '/analytics-' + section;
    const detail = base + '/' + metric + '?limit=4';
    const toggle = () => act(async () => container.querySelector('button')!.click());
    overviewRequest.mockResolvedValue({ actualDate: '2026-11-01', periods: null, metrics: [] });
    request.mockResolvedValueOnce({ weeks: Array(4).fill({}) })
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue({ weeks: Array(10).fill({}) });
    await visit(Layout, base, <FullTable />);
    await visit(Layout, detail);
    await visit(Layout, base, <FullTable />);
    await toggle();
    expect(store.getState()[slice].error).toBe('offline');
    expect.soft(store.getState()[slice].dashboardData).toBeNull();
    expect.soft(container.textContent).not.toContain('data:4');
    await toggle();
    await toggle();
    expect.soft(request).toHaveBeenCalledTimes(3);
    expect.soft(container.textContent).toContain('data:10');
    await toggle();
    await toggle();
    expect.soft(request).toHaveBeenCalledTimes(3);
    await visit(Layout, detail);
    await visit(Layout, base, <FullTable />);
    expect(container.textContent).not.toContain('data:');
    await toggle();
    expect(request.mock.calls.map(([url]) => new URL(url, location.origin).searchParams.get('limit')))
      .toEqual(['4', '10', '10', '4', '10']);
  });
});
