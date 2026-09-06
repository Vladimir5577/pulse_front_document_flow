'use client';

import { Accordion } from '@heroui/react';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { useEffect, useMemo, useState } from 'react';
import { fetchTkoCustomPeriodData } from '@/redux/analyticsTko/analyticsTkoThunk';
import { resetCustomPeriodData } from '@/redux/analyticsTko/analyticsTkoSlice';
import {
  type AnalyticsTkoReportChildNode,
  TkoRootMetricKey,
} from '@/types/features/analyticsTko';
import { TKO_SUMMARY_MAX_LIMIT } from '../constants';
import { parseTkoMetricKey } from '../utils/parseTkoMetricKey';
import TkoPolygonAccordionItem from './TkoPolygonAccordionItem';

const POLYGON_SORT_METRIC_KEY = TkoRootMetricKey.TerminalVolume;

export default function TkoPolygonDetail() {
  const dispatch = useAppDispatch();
  const { dashboardData, customPeriodLoading, customPeriodError } = useAppSelector(
    (state) => state.analyticsTko,
  );
  const { limit, offset } = useAppSelector((state) => state.analyticsFilters);

  const [openItemKey, setOpenItemKey] = useState<string | null>(null);

  const sortedPolygons = useMemo((): { polygon: AnalyticsTkoReportChildNode; totalValue: number }[] => {
    const allWeeks = dashboardData?.weeks;
    if (!allWeeks || allWeeks.length === 0) {
      return [];
    }

    const polygonValueSums = new Map<string, number>();
    allWeeks.forEach((week) => {
      const sortMetricReport = week.reports.find(
        (report) => report.metric_key === POLYGON_SORT_METRIC_KEY,
      );
      sortMetricReport?.children?.forEach((polygon) => {
        const currentSum = polygonValueSums.get(polygon.metric_key) ?? 0;
        polygonValueSums.set(polygon.metric_key, currentSum + (polygon.valueNumber ?? 0));
      });
    });

    const polygons = allWeeks[0].reports.find(
      (report) => report.metric_key === POLYGON_SORT_METRIC_KEY,
    )?.children;
    if (!polygons) {
      return [];
    }

    const polygonsCopy = structuredClone(polygons);
    polygonsCopy.sort((a, b) => {
      const sumA = polygonValueSums.get(a.metric_key) ?? 0;
      const sumB = polygonValueSums.get(b.metric_key) ?? 0;
      return sumB - sumA;
    });

    return polygonsCopy.map((polygon) => ({
      polygon,
      totalValue: polygonValueSums.get(polygon.metric_key) ?? 0,
    }));
  }, [dashboardData]);

  useEffect(() => {
    if (!openItemKey) {
      dispatch(resetCustomPeriodData());
      return;
    }

    const lastIndex = (dashboardData?.availableWeeks?.length || 0) - 1;
    if (lastIndex < 0) {
      return;
    }

    // Тот же потолок, что у сводки (FE-06): иначе детализация считала период
    // шире KPI и упиралась в 400 period_too_long на бэкенде.
    const effectiveLimit = Math.min(limit, TKO_SUMMARY_MAX_LIMIT);
    const period = {
      endDate: dashboardData?.availableWeeks[lastIndex - offset]?.endDate,
      startDate: dashboardData?.availableWeeks[Math.max(0, lastIndex - (offset + effectiveLimit - 1))]?.startDate,
    };

    if (!period.startDate || !period.endDate) {
      return;
    }

    const { polygonId } = parseTkoMetricKey(openItemKey);

    if (!polygonId) {
      return;
    }

    void dispatch(
      fetchTkoCustomPeriodData({
        startDate: period.startDate,
        endDate: period.endDate,
        polygonId,
      }),
    );
    // offset/limit участвуют в расчёте периода: без них смена диапазона при
    // открытом полигоне оставляла в детализации даты и данные прошлого периода.
  }, [openItemKey, dashboardData, dispatch, offset, limit]);

  return (
    <>
      <h2 className="text-xl font-semibold mb-3">Детальная аналитика ТКО по полигонам и дням</h2>
      <Accordion
        variant="surface"
        onExpandedChange={(prop) => {
          const metricKey = [...prop][0];
          setOpenItemKey((metricKey as string) || null);
        }}
      >
        {sortedPolygons.map(({ polygon, totalValue }) => (
          <TkoPolygonAccordionItem
            key={polygon.metric_key}
            polygon={polygon}
            totalValue={totalValue}
            isContentVisible={polygon.metric_key === openItemKey}
            isLoading={customPeriodLoading && openItemKey === polygon.metric_key}
            error={openItemKey === polygon.metric_key ? customPeriodError : null}
          />
        ))}
      </Accordion>
    </>
  );
}
