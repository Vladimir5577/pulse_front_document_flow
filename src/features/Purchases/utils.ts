import { PURCHASE_STEPPER_STEPS } from './constants';

export type PurchaseChipColor = 'default' | 'accent' | 'success' | 'warning' | 'danger';

export function getPurchaseStatusColor(status: string): PurchaseChipColor {
  switch (status) {
    case 'APPROVERS_PENDING':
    case 'CEO_APPROVE_PENDING':
      return 'accent';
    case 'CONTRACT_PENDING':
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

/** Цвет заливки прогресса. Якоря: выход из черновика, подпись директора, оплата счёта.
 *  Отдельно от getPurchaseStatusColor: там CEO_APPROVED зелёный, а в баре зелёный означает финиш —
 *  иначе на середине пути полоса «позеленеет», а потом откатится в жёлтый на счёте. */
function getPurchaseProgressTone(status: string): PurchaseChipColor {
  switch (status) {
    // Ушла из черновика — идёт по согласантам и директору
    case 'NEW':
    case 'APPROVERS_PENDING':
    case 'APPROVERS_DONE':
    case 'CEO_APPROVE_PENDING':
      return 'accent';
    // Директор подписал — готовится договор, пошли деньги
    case 'CEO_APPROVED':
    case 'CONTRACT_PENDING':
    case 'INVOICE_SENT':
      return 'warning';
    // Счёт оплачен — остаётся поставка
    case 'INVOICE_PAID':
    case 'DELIVERED':
    case 'DONE':
      return 'success';
    case 'REJECTED':
      return 'danger';
    // DRAFT, CANCELLED — заявка ещё (или уже) не в работе
    default:
      return 'default';
  }
}

export interface PurchaseProgress {
  /** Индекс текущего шага в PURCHASE_STEPPER_STEPS; -1 у CANCELLED — путь оборван. */
  step: number;
  total: number;
  tone: PurchaseChipColor;
}

/** Позиция заявки на основном пути. Единственное место, где статус переводится в шаг степпера:
 *  им пользуются и PurchaseStepper, и колонка «Прогресс» в списке. */
export function getPurchaseProgress(status: string): PurchaseProgress {
  /* REJECTED — остановка на шаге «Новая» (заявка вернулась к автору и пойдёт по кругу заново);
     APPROVERS_DONE — мгновенный проходной статус, в степпере равен шагу согласования. */
  const effectiveStatus = status === 'REJECTED'
    ? 'NEW'
    : status === 'APPROVERS_DONE'
      ? 'APPROVERS_PENDING'
      : status;

  return {
    step: PURCHASE_STEPPER_STEPS.findIndex((step) => step.value === effectiveStatus),
    total: PURCHASE_STEPPER_STEPS.length,
    tone: getPurchaseProgressTone(status),
  };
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
