export function formatDocumentDate(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('ru-RU');
}

export function compareStrings(
  a: string | null | undefined,
  b: string | null | undefined,
): number {
  return (a ?? '').localeCompare(b ?? '', 'ru');
}

export function compareNumbers(a: number, b: number): number {
  return a - b;
}

export function compareDates(
  a: string | null | undefined,
  b: string | null | undefined,
): number {
  const timeA = a ? new Date(a).getTime() : 0;
  const timeB = b ? new Date(b).getTime() : 0;
  return (Number.isNaN(timeA) ? 0 : timeA) - (Number.isNaN(timeB) ? 0 : timeB);
}

export function compareBooleans(a: boolean, b: boolean): number {
  return Number(a) - Number(b);
}
