'use client';

import { ChartAreaStackedNormalized, ChartLinePoints } from '@gravity-ui/icons';
import { ToggleIconed } from '@/components/ToggleIconed';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { useEffect, useState } from 'react';
import type { CurveType } from 'recharts/types/shape/Curve';

export function ChartLinesToggle() {
  const [getChartLineType, setChartLineType] = useLocalStorage<CurveType>('chartLineType');
  const [lineType, setLineType] = useState<CurveType>('natural');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const storedType = getChartLineType();
    if (storedType) {
      setLineType(storedType);
    }
  }, [getChartLineType]);

  const handleLineTypeChange = (newType: string) => {
    const newCurveType = newType as CurveType;
    setLineType(newCurveType);
    setChartLineType(newCurveType);
    window.dispatchEvent(new Event('storage'));
  };

  if (!mounted) {
    return <div className="h-9 w-[68px] rounded-full bg-content1 border border-default/40" />;
  }

  return (
    <ToggleIconed
      ariaLabel="Тип линий графика"
      value={lineType as string}
      onValueChange={handleLineTypeChange}
      options={[
        {
          value: 'natural',
          icon: ChartAreaStackedNormalized,
          tooltip: 'Закругленные',
        },
        {
          value: 'linear',
          icon: ChartLinePoints,
          tooltip: 'Ломаные',
        },
      ]}
    />
  );
}
