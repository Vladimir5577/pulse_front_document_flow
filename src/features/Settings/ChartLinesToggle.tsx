'use client';

import { Button } from '@heroui/react';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { cn } from '@/lib/utils';
import { useEffect, useState } from 'react';
import type { CurveType } from 'recharts/types/shape/Curve';

const CHART_LINE_TYPES = ['natural', 'linear'] as const satisfies readonly CurveType[];

const CHART_LINE_LABELS: Record<(typeof CHART_LINE_TYPES)[number], string> = {
  natural: 'Закруглённые',
  linear: 'Ломаные',
};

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

  const setLineTypeValue = (nextType: CurveType) => {
    setLineType(nextType);
    setChartLineType(nextType);
    window.dispatchEvent(new Event('storage'));
  };

  if (!mounted) {
    return <div className="ml-auto h-7 w-48 rounded-md bg-default/40" />;
  }

  return (
    <div className="flex w-full flex-wrap justify-end gap-2">
      {CHART_LINE_TYPES.map((item) => (
        <Button
          key={item}
          type="button"
          size="sm"
          variant={lineType === item ? 'secondary' : 'ghost'}
          className={cn('h-7 px-2 text-xs', lineType !== item && 'text-muted')}
          onPress={() => setLineTypeValue(item)}
        >
          {CHART_LINE_LABELS[item]}
        </Button>
      ))}
    </div>
  );
}
