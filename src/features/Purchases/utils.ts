export type PurchaseChipColor = 'default' | 'accent' | 'success' | 'warning' | 'danger';

export function getPurchaseStatusColor(status: string): PurchaseChipColor {
  switch (status) {
    case 'APPROVERS_PENDING':
    case 'CEO_APPROVE_PENDING':
      return 'accent';
    case 'INVOICE_SENT':
    case 'INVOICE_PAID':
      return 'warning';
    case 'APPROVERS_DONE':
    case 'CEO_APPROVED':
    case 'DELIVERED':
    case 'DONE':
      return 'success';
    case 'REJECTED':
      return 'danger';
    default:
      return 'default';
  }
}

/** Число без символа валюты: «618 000». Все пробелы — NBSP, иначе сумма переносится по строкам в узкой колонке. */
export function formatPurchaseNumber(value: number): string {
  return new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 })
    .format(value)
    .replace(/\s/g, '\u00A0');
}

/** Сумма в рублях: «618 000 ₽». Для таблиц, где «₽» вынесен в шапку колонки, — formatPurchaseNumber. */
export function formatPurchaseAmount(value: number): string {
  return `${formatPurchaseNumber(value)}\u00A0₽`;
}

const FINAL_STATUSES = new Set(['DONE', 'CANCELLED']);

/** Срок прошёл, а заявка ещё не закрыта. */
export function isPurchaseOverdue(dueDate: string | null, status: string): boolean {
  if (!dueDate || FINAL_STATUSES.has(status)) {
    return false;
  }
  const due = new Date(`${dueDate}T23:59:59`);
  return !Number.isNaN(due.getTime()) && due.getTime() < Date.now();
}
