import type { TkoExportLevel } from '@/types/features/tkoFill';

export interface MachineryWorkRow {
  name: string;
  hours: string;
}

export interface TimedEventRow {
  text: string;
  from: string;
  to: string;
}

const MAX_TKO_NUMBER = 100_000_000_000; // 1e11 (граница NUMERIC(14, 3))

const TKO_NUMBER_FORMATTER = new Intl.NumberFormat('ru-RU', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 3,
});

/**
 * Разбирает строку поля «Работа техники» (`Трактор: 8 моточасов; ...`) в список строк для модалки.
 * Полностью повторяет логику legacy `fill_report.html.twig`.
 */
export function parseMachineryWork(value: string): MachineryWorkRow[] {
  const normalized = value.trim();
  if (!normalized) {
    return [];
  }

  const rows: MachineryWorkRow[] = [];
  const parts = normalized
    .split(/[;\n]+/)
    .map((part) => part.trim())
    .filter(Boolean);

  for (const part of parts) {
    const explicit = part.match(/^(.+?)\s*[:—]\s*([\d.,]+)\s*(?:моточас(?:а|ов)?|мч)?$/i);
    if (explicit) {
      rows.push({
        name: explicit[1].trim(),
        hours: explicit[2].replace(',', '.'),
      });
      continue;
    }

    const hyphenated = part.match(
      /^(.+?)(?:\s+-\s*|\s*-\s+)([\d.,]+)\s*(?:моточас(?:а|ов)?|мч)?$|^(.+?)\s*-\s*([\d.,]+)\s*(?:моточас(?:а|ов)?|мч)$/i,
    );
    if (hyphenated) {
      rows.push({
        name: (hyphenated[1] ?? hyphenated[3] ?? '').trim(),
        hours: (hyphenated[2] ?? hyphenated[4] ?? '').replace(',', '.'),
      });
      continue;
    }

    const hoursOnly = part.match(/^([\d.,]+)\s*(?:моточас(?:а|ов)?|мч)$/i);
    if (hoursOnly) {
      rows.push({
        name: '',
        hours: hoursOnly[1].replace(',', '.'),
      });
      continue;
    }

    rows.push({ name: part, hours: '' });
  }

  return rows;
}

/**
 * Сериализует строки модалки «Работа техники» в формат `Трактор: 8 моточасов; ...`.
 */
export function serializeMachineryWork(rows: ReadonlyArray<MachineryWorkRow>): string {
  return rows
    .map((row) => {
      const name = row.name.trim();
      const hours = row.hours.trim();

      if (!name && !hours) return null;
      if (!hours) return name;
      if (!name) return `${hours} моточасов`;
      return `${name}: ${hours} моточасов`;
    })
    .filter((item): item is string => Boolean(item))
    .join('; ');
}

/**
 * Разбирает строку интервальных событий (`Описание: 10:00–12:30; ...`) в строки для модалки.
 */
export function parseTimedEvents(value: string): TimedEventRow[] {
  const normalized = value.trim();
  if (!normalized) {
    return [];
  }

  return normalized
    .split(/[;\n]+/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const match = part.match(
        /^(.+?)\s*(?:—|-|:)\s*(\d{2}:\d{2})\s*(?:–|—|-|по)\s*(\d{2}:\d{2})\s*$/i,
      );
      if (match) {
        return { text: match[1].trim(), from: match[2], to: match[3] };
      }

      const bareMatch = part.match(/^(\d{2}:\d{2})\s*(?:–|—|-|по)\s*(\d{2}:\d{2})\s*$/i);
      if (bareMatch) {
        return { text: '', from: bareMatch[1], to: bareMatch[2] };
      }

      return { text: part, from: '', to: '' };
    });
}

/**
 * Сериализует строки модалки интервалов в формат `Описание: 10:00–12:30; ...`.
 */
export function serializeTimedEvents(rows: ReadonlyArray<TimedEventRow>): string {
  return rows
    .map((row) => {
      const text = row.text.trim();
      const from = row.from.trim();
      const to = row.to.trim();

      if (!text && !from && !to) return null;
      if (!from && !to) return text;

      const interval = [from, to].filter(Boolean).join('–');
      if (!text) return interval;
      return `${text}: ${interval}`;
    })
    .filter((item): item is string => Boolean(item))
    .join('; ');
}

/** Маска ввода времени `HH:MM` (только цифры, до 4 цифр). */
export function maskTimeInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) {
    return digits;
  }
  return `${digits.slice(0, 2)}:${digits.slice(2)}`;
}

/**
 * Парсер числового значения ТКО (`0 <= v < 1e11`).
 * Поддерживает пробелы-разделители тысяч и запятую как десятичный разделитель.
 */
export function parseTkoNumber(raw: string): { valid: boolean; value: number | null } {
  const trimmed = raw.trim();
  if (trimmed === '') {
    return { valid: true, value: null };
  }

  const normalized = trimmed.replace(/[\s\u00A0\u202F]+/g, '').replace(',', '.');
  if (!/^\d+(?:\.\d+)?$/.test(normalized)) {
    return { valid: false, value: null };
  }

  const num = Number(normalized);
  if (!Number.isFinite(num) || num < 0 || Math.round(num * 1000) / 1000 >= MAX_TKO_NUMBER) {
    return { valid: false, value: null };
  }

  return { valid: true, value: num };
}

/**
 * Форматирует числовое значение ТКО для отображения: разделитель тысяч — пробел,
 * до 3 знаков после запятой без лишних нулей, `—` для пустых (и опционально нулевых) значений.
 */
export function formatTkoNumber(
  raw: string | number | null | undefined,
  options?: { hideZero?: boolean },
): string {
  if (raw === null || raw === undefined) {
    return '—';
  }

  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) return '—';
    if (options?.hideZero && raw === 0) return '—';
    return TKO_NUMBER_FORMATTER.format(raw).replace(/[\u00A0\u202F]/g, ' ');
  }

  const trimmed = raw.trim();
  if (!trimmed) {
    return '—';
  }

  const parsed = parseTkoNumber(trimmed);
  if (!parsed.valid || parsed.value === null) {
    return trimmed;
  }

  if (options?.hideZero && parsed.value === 0) {
    return '—';
  }

  return TKO_NUMBER_FORMATTER.format(parsed.value).replace(/[\u00A0\u202F]/g, ' ');
}

function formatDateDdMmYyyy(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!match) return iso;
  return `${match[3]}.${match[2]}.${match[1]}`;
}

export function formatWeekRangeLabel(startIso: string, endIso: string): string {
  if (!startIso || !endIso) return '';
  return `${formatDateDdMmYyyy(startIso)} — ${formatDateDdMmYyyy(endIso)}`;
}

export function buildTkoExportUrl(params: {
  level: TkoExportLevel;
  period: string;
  polygonId?: number | null;
}): string {
  const query = new URLSearchParams({
    level: params.level,
    period: params.period,
  });
  if (params.polygonId != null && params.polygonId > 0) {
    query.set('polygon_id', String(params.polygonId));
  }
  return `/spa/api/tko/analytics/export?${query.toString()}`;
}

export function buildTkoExportFilename(level: TkoExportLevel, period: string): string {
  if (level === 'day') return `tko_dni_${period}.xlsx`;
  if (level === 'week') return `tko_nedeli_${period.slice(0, 7)}.xlsx`;
  if (level === 'month') return `tko_mesyacy_${period.slice(0, 4)}.xlsx`;
  return `tko_svodka_${period}.xlsx`;
}

/**
 * Разбирает текст из буфера обмена (формат TSV из Excel/Google Sheets) в 2D-матрицу ячеек.
 * Возвращает `null`, если в буфере одиночное значение (1×1) — тогда срабатывает обычная вставка.
 */
export function parseClipboardGrid(rawText: string): string[][] | null {
  if (!rawText) return null;

  const normalized = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let inQuotes = false;

  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];

    if (inQuotes) {
      if (ch === '"') {
        if (normalized[i + 1] === '"') {
          currentCell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        currentCell += ch;
      }
      continue;
    }

    if (ch === '"' && currentCell === '') {
      inQuotes = true;
    } else if (ch === '\t') {
      currentRow.push(currentCell.trim());
      currentCell = '';
    } else if (ch === '\n') {
      currentRow.push(currentCell.trim());
      rows.push(currentRow);
      currentRow = [];
      currentCell = '';
    } else {
      currentCell += ch;
    }
  }

  // Последняя строка (игнорируем пустой хвост после завершающего перевода строки из Excel)
  if (currentRow.length > 0 || currentCell !== '') {
    currentRow.push(currentCell.trim());
    rows.push(currentRow);
  }

  if (rows.length === 0) return null;
  if (rows.length === 1 && rows[0].length <= 1) return null;

  return rows;
}
