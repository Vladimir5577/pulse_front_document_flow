export type PurchaseChipColor = 'default' | 'accent' | 'success' | 'warning' | 'danger';

/** Кнопка решения: «Что сделать: Кто». Автор всегда «Заявитель».
 *  Именная задача из пула (зам) — роль пула, не ФИО: «Согласовать: Профильный зам».
 *  «Оплачено» — только у финансового директора. Этап оплаты в маршруте часто
 *  стоит на отделе закупок, и ему нужна та же подпись, что у остальных. */
export function purchaseDecisionActionLabel(
  purpose: string | undefined,
  title: string | undefined,
  assignmentType?: string,
  poolLabel?: string | null,
  roleCode?: string | null,
): string {
  const who = assignmentType === 'AUTHOR' ? 'Заявитель' : poolLabel?.trim() || title?.trim() || '';
  const action =
    roleCode === 'FINANCE_DIRECTOR' ? 'Оплачено'
      : purpose === 'DELIVERY' ? 'Подтвердить получение'
        : purpose === 'PAYMENT' && roleCode !== 'PURCHASE_DEPARTMENT' ? 'Оплачено'
          : purpose === 'TRIAGE' ? 'Разобрать заявку'
            : 'Согласовать';
  return who ? `${action}: ${who}` : action;
}

/** Согласование закрыто, но этап исполнения ещё живой — не «уже утвердили». */
export function isPurchaseInExecution(
  status: string,
  currentStage: { title?: string } | null | undefined,
): boolean {
  return status === 'APPROVED' && currentStage != null;
}

export function displayPurchaseStatusLabel(
  status: { value: string; label: string },
  currentStage: { title?: string } | null | undefined,
): string {
  return isPurchaseInExecution(status.value, currentStage) ? 'На исполнении' : status.label;
}

export function getPurchaseStatusColor(status: string): PurchaseChipColor {
  switch (status) {
    case 'ON_APPROVAL':
      return 'accent';
    case 'INVOICE_PAID':
      return 'warning';
    case 'APPROVED':
    case 'DELIVERED':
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

/**
 * SKIPPED — динамический этап, на который разбирающий никого не назначил.
 * В заявке его нет: это не «пропущенный шаг», а шаг, которого не было.
 */
export function visiblePurchaseStages<T extends { status: { value: string } }>(stages: T[]): T[] {
  return stages.filter((stage) => stage.status.value !== 'SKIPPED');
}

/** Срок поставки прошёл, а заявка ещё не доставлена и не отменена. */
export function isPurchaseOverdue(dueDate: string | null, status: string): boolean {
  if (!dueDate || status === 'DELIVERED' || status === 'CANCELLED') {
    return false;
  }
  const due = new Date(`${dueDate}T23:59:59`);
  return !Number.isNaN(due.getTime()) && due.getTime() < Date.now();
}
