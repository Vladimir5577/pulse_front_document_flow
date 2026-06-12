'use client';

import { useEffect, useMemo, useState } from 'react';
import type { CurveType } from 'recharts/types/shape/Curve';

import { formatDayMonthHumanized } from '@/lib/utils';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { useAppSelector } from '@/redux/hooks';
import type { StackedChartDatum } from '@/types/charts';

import { ContainersAndScrapChart } from './ContainersAndScrapChart';

const DENSITY_UNIT = 'кг/м³';

type GarbageTrucksChartProps = {
  title: string;
  volumeKeys: string[];
  weightKey: string;
};

function sumDayValues(values: Record<string, string>, keys: string[]): number {
  let sum = 0;
  let hasValue = false;

  for (const key of keys) {
    const raw = values[key];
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

  return hasValue ? sum : 0;
}

function hasValidDayDensity(values: Record<string, string>, volumeKeys: string[], weightKey: string): boolean {
  const volume = sumDayValues(values, volumeKeys);
  const weight = Number(values[weightKey]);
  return volume > 0 && Number.isFinite(weight) && weight > 0;
}

export function GarbageTrucksChart({ title, volumeKeys, weightKey }: GarbageTrucksChartProps) {
  const periodData = useAppSelector((state) => state.analyticsTko.customPeriodData);

  const [getChartLineType] = useLocalStorage<CurveType>('chartLineType');
  const [lineType, setLineType] = useState<CurveType>('natural');

  useEffect(() => {
    const storedType = getChartLineType();
    if (storedType) {
      setLineType(storedType);
    }
    const handleStorageChange = () => {
      setLineType(getChartLineType() || 'natural');
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, [getChartLineType]);

  const hasValidDensityData = useMemo(() => {
    if (!periodData?.days.length) {
      return false;
    }

    return periodData.days.some((day) => hasValidDayDensity(day.values, volumeKeys, weightKey));
  }, [periodData, volumeKeys, weightKey]);

  const chartData = useMemo<StackedChartDatum[]>(() => {
    if (!periodData) {
      return [];
    }

    return periodData.days.map((day) => {
      const volume = sumDayValues(day.values, volumeKeys);
      const weight = Number(day.values[weightKey]);
      const hasDensity = volume > 0 && Number.isFinite(weight) && weight > 0;
      const density = hasDensity ? (weight * 1000) / volume : 0;
      return {
        label: formatDayMonthHumanized(day.date).replace(/\.$/, ''),
        value: Number(density.toFixed(2)),
      };
    });
  }, [periodData, volumeKeys, weightKey]);

  if (!periodData) {
    return null;
  }

  return (
    <div className="mb-4">
      <h3 className="mb-2 text-xs font-semibold text-foreground">{title}</h3>
      {hasValidDensityData ? (
        <ContainersAndScrapChart chartData={chartData} unit={DENSITY_UNIT} curveType={lineType} maxHeight={300} />
      ) : (
        <p className="text-sm text-muted-foreground">Недостаточно данных для расчета</p>
      )}
    </div>
  );
}
