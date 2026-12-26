'use client';

interface ReportDiffValueProps {
  value: number;
  /** Предыдущее значение из существующего отчёта: undefined — отчёта нет, null — в отчёте значение не задано */
  previousValue?: number | null;
  format: (value: number) => string;
  highlightNegative?: boolean;
}

export function ReportDiffValue({
  value,
  previousValue,
  format,
  highlightNegative = false,
}: ReportDiffValueProps) {
  const newText = format(value);
  const negativeClass = highlightNegative && value < 0 ? 'text-danger' : '';

  if (previousValue === undefined) {
    return negativeClass ? <span className={negativeClass}>{newText}</span> : <>{newText}</>;
  }

  const oldText = previousValue === null ? '—' : format(previousValue);
  if (oldText === newText) {
    return negativeClass ? <span className={negativeClass}>{newText}</span> : <>{newText}</>;
  }

  return (
    <span className="inline-flex flex-col items-end leading-tight">
      <span className="text-muted text-[11px] font-normal line-through">
        {oldText}
      </span>
      <span className={negativeClass ? `${negativeClass} font-semibold` : 'text-success font-semibold'}>
        {newText}
      </span>
    </span>
  );
}
