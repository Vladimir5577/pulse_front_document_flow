import type { TkoExportLevel } from '@/types/features/tkoFill';

export interface TimedEventRow {
  text: string;
  from: string;
  to: string;
}

const MAX_TKO_NUMBER = 100_000_000_000; // 1e11 (граница NUMERIC(14, 3))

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

export function buildTkoExportFilename(_level: TkoExportLevel, period: string): string {
  return `tko_dni_${period}.xlsx`;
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
