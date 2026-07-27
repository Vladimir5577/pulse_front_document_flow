export type PurchaseChipColor = 'default' | 'accent' | 'success' | 'warning' | 'danger';

export function getPurchaseStatusColor(status: string): PurchaseChipColor {
  switch (status) {
    case 'PENDING_APPROVAL':
    case 'IN_PROGRESS':
      return 'accent';
    case 'AWAITING_PAYMENT':
    case 'PAID':
      return 'warning';
    case 'APPROVED':
    case 'DELIVERED':
    case 'DONE':
      return 'success';
    case 'REJECTED':
      return 'danger';
    default:
      return 'default';
  }
}

/** Сумма в рублях: 618 000 ₽. */
export function formatPurchaseAmount(value: number): string {
  return `${new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 })
    .format(value)
    .replace(/[  ]/g, ' ')} ₽`;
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
