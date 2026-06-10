import { formatValueMillions } from '@/lib/utils';
import type { AnalyticsTkoWeekPolygonsApiResponse } from '@/types/features/analyticsTko';

export const cardColumnClassName = 'inline-block min-w-[80px] w-[80px]';

export const cardTitleClassName = 'text-sm font-medium text-muted-foreground';
export const cardValueClassName = 'text-xs font-bold text-foreground mt-3';

const cardRowBaseClassName = 'gap-3 border-b border-border/60 py-1.5 text-xs last:border-b-0';
export const cardRowClassName = `flex items-center justify-between ${cardRowBaseClassName}`;
export const cardRowMultiClassName = `block ${cardRowBaseClassName}`;

export const cardRowStripeClassName = 'bg-foreground/5';

/** Чередующийся фон строк (зебра): подсвечивает нечётные строки. */
export function cardRowZebra(index: number): string {
  return index % 2 === 1 ? cardRowStripeClassName : '';
}

export type MetricCardProps = {
  data: AnalyticsTkoWeekPolygonsApiResponse;
};

export function formatValueWithUnit(value: number | null | undefined, unit: string) {
  if (value == null) {
    return <span className="text-muted-foreground">—</span>;
  }

  return (
    <span className="tabular-nums">
      {formatValueMillions(value)}
      {unit && <span className="ml-1 text-muted-foreground">{unit}</span>}
    </span>
  );
}
