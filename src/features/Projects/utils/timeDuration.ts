/** Минуты в строке `2д 3ч 30м`. Сутки — 8 часов. */
const HOUR = 60;
const DAY = 8 * HOUR;
const MAX_TIME_MINUTES = 10000 * HOUR;

export function formatDuration(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return '0';
  const whole = Math.floor(minutes);
  const days = Math.floor(whole / DAY);
  const hours = Math.floor((whole % DAY) / HOUR);
  const mins = whole % HOUR;
  const parts: string[] = [];
  if (days) parts.push(`${days}д`);
  if (hours) parts.push(`${hours}ч`);
  if (mins) parts.push(`${mins}м`);
  return parts.join(' ') || '0';
}

/** null — строка не разбирается или сумма не в (0, 10000 ч]. */
export function parseDuration(input: string): number | null {
  const text = input.trim().toLowerCase();
  if (!text) return null;
  const match = /^(?:(\d+)\s*д)?\s*(?:(\d+)\s*ч)?\s*(?:(\d+)\s*м)?$/.exec(text);
  if (!match || (match[1] == null && match[2] == null && match[3] == null)) return null;
  const total = Number(match[1] ?? 0) * DAY + Number(match[2] ?? 0) * HOUR + Number(match[3] ?? 0);
  if (total <= 0 || total > MAX_TIME_MINUTES) return null;
  return total;
}

export function durationPair(logged: number, estimate: number | null | undefined): string | null {
  const hasLogged = logged > 0;
  const hasEstimate = (estimate ?? 0) > 0;
  if (!hasLogged && !hasEstimate) return null;
  const spent = hasLogged ? formatDuration(logged) : '0';
  const planned = hasEstimate ? formatDuration(estimate ?? 0) : '0';
  return `${spent} / ${planned}`;
}
