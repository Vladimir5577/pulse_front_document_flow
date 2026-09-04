'use client';

import { ChartTooltip } from '@heroui-pro/react';
import { BarChart } from '@heroui-pro/react/bar-chart';
import { Card, Chip, Tooltip } from '@heroui/react';
import { Cell } from 'recharts';

import { formatValueMillions } from '@/lib/utils';
import {
  TkoRootMetricKey,
  type AnalyticsTkoWeekPolygonsApiResponse,
} from '@/types/features/analyticsTko';

const DENSITY_UNIT = 'кг/м³';

function colorByValue(value: number, min: number, max: number, index: number): string {
  // Одинаковые значения: (value - min) / 0 = NaN, и success-ветка не срабатывала,
  // хотя это и есть максимум.
  if (max === min) {
    return 'var(--color-success)';
  }

  const normalized = (value - min) / (max - min);
  if (normalized > 7 / 8) {
    return 'var(--color-success)';
  }

  return 'var(--color-warning)';
}

interface GarbageTrucksBarChartDatum extends Record<string, string | number> {
  /** Полное имя полигона: уникально, поэтому годится в React key. */
  id: string;
  polygon: string;
  density: number;
  volume: number;
  weight: number;
}

type UnresolvedPolygon = {
  name: string;
  volume: number | null;
  weight: number | null;
  density: number | null;
};

function formatUnresolvedDensity(density: number | null): string {
  if (density == null || !Number.isFinite(density)) {
    return '—';
  }

  return `${formatValueMillions(density, 2)} ${DENSITY_UNIT}`;
}

type GarbageTrucksBarChartProps = {
  data: AnalyticsTkoWeekPolygonsApiResponse;
};

function buildChartData(data: AnalyticsTkoWeekPolygonsApiResponse): {
  chartData: GarbageTrucksBarChartDatum[];
  unresolvedPolygons: UnresolvedPolygon[];
} {
  const volumeKey = TkoRootMetricKey.GarbageTrucksVolume;
  const weightKey = TkoRootMetricKey.GarbageTrucksWeight;
  const chartData: GarbageTrucksBarChartDatum[] = [];
  const unresolvedPolygons: UnresolvedPolygon[] = [];

  for (const row of data.rows) {
    const volume = row.values[volumeKey];
    const weight = row.values[weightKey];
    const hasDensityInputs =
      volume != null && weight != null && volume > 0 && weight > 0;
    const density = hasDensityInputs ? (weight * 1000) / volume : null;
    if ((density != null && density > 500) || !hasDensityInputs) {
      unresolvedPolygons.push({
        name: row.name,
        volume: volume ?? null,
        weight: weight ?? null,
        density: density != null ? Number(density.toFixed(2)) : null,
      });
      continue;
    }

    chartData.push({
      id: row.name,
      polygon: row.name.split(' ')[0],
      density: Number(density!.toFixed(2)),
      volume: volume!,
      weight: weight!,
    });
  }

  chartData.sort((a, b) => a.density - b.density);

  return { chartData, unresolvedPolygons };
}

function UnresolvedPolygonsList({ polygons }: { polygons: UnresolvedPolygon[] }) {
  if (polygons.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs text-muted-foreground">Некорректные данные либо их недостаточно для расчета удельного веса:</p>
      <div className="flex flex-wrap gap-2">
        {polygons.map((polygon) => (
          <Tooltip key={polygon.name} delay={300}>
            <Tooltip.Trigger>
              {polygon.density != null && polygon.density > 0 ? (
                <Chip size="sm" variant="soft" color="accent">
                  {polygon.name}
                </Chip>
              ) : (
                <Chip size="sm" variant="soft" color="danger">
                  {polygon.name}
                </Chip>
              )}
            </Tooltip.Trigger>
            <Tooltip.Content placement="top">
              {formatUnresolvedDensity(polygon.density)}
            </Tooltip.Content>
          </Tooltip>
        ))}
      </div>
    </div>
  );
}

export function GarbageTrucksBarChart({ data }: GarbageTrucksBarChartProps) {
  const { chartData, unresolvedPolygons } = buildChartData(data);
  const densityValues = chartData.map((item) => item.density);
  const minDensity = densityValues.length ? Math.min(...densityValues) : 0;
  const maxDensity = densityValues.length ? Math.max(...densityValues) : 0;

  if (chartData.length === 0) {
    return (
      <Card className="mb-4">
        <Card.Header>
          <Card.Title className="text-sm font-semibold">Удельный вес Вывоз ТКО Мусоровозы</Card.Title>
        </Card.Header>
        <Card.Content className="flex flex-col gap-3">
          <p className="text-sm text-muted-foreground">Недостаточно данных для расчета</p>
          <UnresolvedPolygonsList polygons={unresolvedPolygons} />
        </Card.Content>
      </Card>
    );
  }

  return (
    <Card className="mb-4 max-w-[700px]">
      <Card.Header>
        <Card.Title className="text-sm font-semibold">Удельный вес Вывоз ТКО Мусоровозы</Card.Title>
        <Card.Description className="text-muted">Сравнение полигонов за неделю, {DENSITY_UNIT}</Card.Description>
      </Card.Header>
      <Card.Content className="h-80 p-3 [&_.recharts-layer]:outline-hidden [&_.recharts-surface]:outline-hidden [&_.recharts-wrapper_*:focus]:outline-none">
        <BarChart data={chartData} height={300} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <BarChart.Grid vertical={false} />
          <BarChart.XAxis dataKey="polygon" interval={0} angle={-20} textAnchor="end" height={56} />
          <BarChart.YAxis
            width={56}
            domain={[0, (dataMax: number) => dataMax * 1.1]}
            tickFormatter={(value: number) => formatValueMillions(value, 0)}
          />
          <BarChart.Tooltip
            content={({ active, label, payload }) => {
              if (!active || !payload?.length) {
                return null;
              }

              const current = payload[0];
              const value = typeof current?.value === 'number' ? current.value : null;
              // Поиск по короткому имени возвращал чужую точку, когда два полигона
              // начинаются одинаково. Recharts и так кладёт сюда саму точку.
              const item = (current?.payload as GarbageTrucksBarChartDatum | undefined) ?? null;
              const indicatorColor =
                value == null ? 'var(--chart-3)' : colorByValue(value, minDensity, maxDensity, 0);

              return (
                <ChartTooltip>
                  <ChartTooltip.Header>{item?.id ?? label}</ChartTooltip.Header>
                  <ChartTooltip.Item>
                    <ChartTooltip.Indicator color={indicatorColor} />
                    <ChartTooltip.Label>Удельный вес</ChartTooltip.Label>
                    <ChartTooltip.Value>
                      {value == null ? '—' : `${formatValueMillions(value, 2)} ${DENSITY_UNIT}`}
                    </ChartTooltip.Value>
                  </ChartTooltip.Item>
                  {item ? (
                    <>
                      <ChartTooltip.Item>
                        <ChartTooltip.Indicator color={indicatorColor} />
                        <ChartTooltip.Label>Объём</ChartTooltip.Label>
                        <ChartTooltip.Value>{formatValueMillions(item.volume, 2)} м³</ChartTooltip.Value>
                      </ChartTooltip.Item>
                      <ChartTooltip.Item>
                        <ChartTooltip.Indicator color={indicatorColor} />
                        <ChartTooltip.Label>Вес</ChartTooltip.Label>
                        <ChartTooltip.Value>{formatValueMillions(item.weight, 2)} т</ChartTooltip.Value>
                      </ChartTooltip.Item>
                    </>
                  ) : null}
                </ChartTooltip>
              );
            }}
          />
          <BarChart.Bar barSize={28} dataKey="density" minPointSize={10} name="Удельный вес" radius={[3, 3, 0, 0]}>
            {chartData.map((item, index) => (
              <Cell
                key={item.id}
                fill={colorByValue(item.density, minDensity, maxDensity, index)}
              />
            ))}
          </BarChart.Bar>
        </BarChart>
      </Card.Content>
      <Card.Footer>
        <UnresolvedPolygonsList polygons={unresolvedPolygons} />
      </Card.Footer>
    </Card>
  );
}
