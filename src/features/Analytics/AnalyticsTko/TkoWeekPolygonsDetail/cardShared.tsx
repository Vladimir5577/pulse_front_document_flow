import { formatValueMillions } from '@/lib/utils';
import type { AnalyticsTkoWeekPolygonsApiResponse } from '@/types/features/analyticsTko';

export const cardClassName =
  'flex flex-col gap-3 print:border print:border-solid print:border-black print:shadow-none';
export const cardColumnClassName = 'inline-block min-w-[85px] w-[85px]';
export const cardColumnLastClassName = 'ml-auto inline-block min-w-[70px] w-[80px] shrink-0 text-right';
export const cardTotalsColumnClassName = `${cardColumnClassName} mr-2 border-r border-border print:border-black`;

export const cardTitleClassName = 'text-sm font-medium text-muted-foreground';
export const cardHeaderClassName = 'flex flex-col items-start gap-1 border-b border-border pb-4 print:border-black';
export const cardValueClassName = 'text-xs font-bold text-foreground mt-3';
export const cardValueMultiClassName = `${cardValueClassName} flex w-full items-center`;

const cardRowBaseClassName = 'gap-3 border-b border-border/60 py-1.5 text-xs last:border-b-0';
export const cardRowClassName = `flex items-center justify-between ${cardRowBaseClassName}`;
export const cardRowMultiClassName = `flex items-center ${cardRowBaseClassName}`;

export const cardRowStripeClassName = 'bg-foreground/5';

/** Чередующийся фон строк (зебра): подсвечивает нечётные строки. */
export function cardRowZebra(index: number): string {
  return index % 2 === 1 ? cardRowStripeClassName : '';
}

export type MetricCardProps = {
  data: AnalyticsTkoWeekPolygonsApiResponse;
};

export function formatValueWithUnit(value: number | null | undefined, unit: string) {
  // Плотность считается делением на суммарный объём: при нуле выходит Infinity,
  // и форматтер печатал его как настоящее значение. Это «нет данных».
  if (value == null || !Number.isFinite(value)) {
    return <span className="text-muted-foreground">—</span>;
  }

  return (
    <span className="tabular-nums">
      {formatValueMillions(value)}
      {unit && <span className="ml-1 text-muted-foreground">{unit}</span>}
    </span>
  );
}
