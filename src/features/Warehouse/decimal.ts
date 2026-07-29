/**
 * Работа с количествами инвентаризации.
 *
 * ⚠ На бэкенде количество — `NUMERIC(14,3)`, в JSON оно приходит СТРОКОЙ.
 * `parseFloat` для хранения или отправки запрещён: обратно уедет float и испортит
 * значение в базе. Поэтому сравниваем и нормализуем строки, а не числа.
 */

/** Разрешённая запись количества: целое или дробное, до трёх знаков после точки. */
const DECIMAL_INPUT_RE = /^-?\d+(?:[.,]\d*)?$/;

/**
 * Приводит введённое человеком количество к каноничной строке для отправки.
 *
 * Запятая (русская раскладка) превращается в точку, лишние нули по краям убираются,
 * чтобы `'01.500'` и `'1.5'` не выглядели как разные факты.
 * `null` — строку разобрать не удалось (пустая или мусор).
 */
export function normalizeDecimal(value: string): string | null {
  const trimmed = value.trim();
  if (trimmed === '' || !DECIMAL_INPUT_RE.test(trimmed)) {
    return null;
  }

  const negative = trimmed.startsWith('-');
  const unsigned = negative ? trimmed.slice(1) : trimmed;
  const [rawInteger, rawFraction = ''] = unsigned.replace(',', '.').split('.');

  const integer = rawInteger.replace(/^0+(?=\d)/, '');
  const fraction = rawFraction.replace(/0+$/, '');
  const magnitude = fraction === '' ? integer : `${integer}.${fraction}`;

  // «-0» и «-0.000» — это ноль; знак у нуля только путает при сравнении.
  if (/^0(\.0*)?$/.test(magnitude)) {
    return '0';
  }

  return negative ? `-${magnitude}` : magnitude;
}

/**
 * Равны ли два количества. `null` здесь — самостоятельное значение «не считали»,
 * поэтому `null === null` истинно, а `null` против `'0'` — ложно.
 */
export function decimalEquals(left: string | null, right: string | null): boolean {
  if (left === null || right === null) {
    return left === right;
  }

  const normalizedLeft = normalizeDecimal(left);
  const normalizedRight = normalizeDecimal(right);
  // Не разобрали — сравниваем как есть, чтобы не объявить разные строки равными.
  if (normalizedLeft === null || normalizedRight === null) {
    return left.trim() === right.trim();
  }

  return normalizedLeft === normalizedRight;
}

/** Считали ли строку. `qtyActual === null` — ещё нет. */
export function isCounted(qtyActual: string | null): boolean {
  return qtyActual !== null;
}

/** Есть ли расхождение: только у посчитанных строк. */
export function hasQtyDiff(qtyExpected: string, qtyActual: string | null): boolean {
  return isCounted(qtyActual) && !decimalEquals(qtyExpected, qtyActual);
}

/**
 * Текст факта для таблицы. «Не считали» и «0» — разные состояния, и показывать
 * их одинаково нельзя: это ломает интерпретацию всей инвентаризации.
 */
export function formatQtyActual(qtyActual: string | null): string {
  return qtyActual === null ? 'не считали' : qtyActual;
}
