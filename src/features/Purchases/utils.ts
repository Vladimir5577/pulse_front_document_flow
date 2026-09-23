export type PurchaseChipColor = 'default' | 'accent' | 'success' | 'warning' | 'danger';

/** Кнопка решения: «Что сделать: Кто». Автор всегда «Автор», не «Заявитель».
 *  Именная задача из пула (зам) — роль пула, не ФИО: «Согласовать: Профильный зам». */
export function purchaseDecisionActionLabel(
  purpose: string | undefined,
  title: string | undefined,
  assignmentType?: string,
  poolLabel?: string | null,
): string {
  const who = assignmentType === 'AUTHOR' ? 'Автор' : poolLabel?.trim() || title?.trim() || '';
  const action =
    purpose === 'DELIVERY' ? 'Подтвердить получение'
      : purpose === 'PAYMENT' ? 'Оплачено'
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

/** Цвет заливки прогресса. Якоря: ушла из черновика, маршрут пройден, счёт оплачен.
 *  Отдельно от getPurchaseStatusColor: там APPROVED зелёный, а в баре зелёный означает
 *  финиш — иначе на середине пути полоса «позеленеет», а потом откатится в жёлтый на счёте. */
function getPurchaseProgressTone(status: string): PurchaseChipColor {
  switch (status) {
    // Идёт по маршруту согласования
    case 'ON_APPROVAL':
      return 'accent';
    // Маршрут пройден — пошли деньги
    case 'APPROVED':
      return 'warning';
    // Счёт оплачен — остаётся поставка
    case 'INVOICE_PAID':
    case 'DELIVERED':
      return 'success';
    case 'REJECTED':
      return 'danger';
    // DRAFT, CANCELLED — заявка ещё (или уже) не в работе
    default:
      return 'default';
  }
}

/**
 * Крупные вехи пути для полосы прогресса в списке.
 *
 * Согласование здесь одна веха, а не цепочка: длина маршрута у каждой заявки
 * своя, и в общем списке дробить её бессмысленно — из семи заявок на экране у
 * каждой был бы свой знаменатель. Кто именно держит заявку сейчас, показывает
 * колонка «Текущий этап» из данных этапа (currentStage), а не полоса.
 */
export const PURCHASE_PROGRESS_STAGES: readonly { value: string; label: string }[] = [
  { value: 'DRAFT', label: 'Черновик' },
  { value: 'ON_APPROVAL', label: 'На согласовании' },
  { value: 'APPROVED', label: 'Согласовано' },
  { value: 'INVOICE_PAID', label: 'Оплачено' },
  { value: 'DELIVERED', label: 'Доставлено' },
];

export interface PurchaseProgress {
  /** Индекс вехи; -1 у CANCELLED — путь оборван. */
  step: number;
  total: number;
  tone: PurchaseChipColor;
}

export function getPurchaseProgress(status: string): PurchaseProgress {
  // REJECTED — остановка на согласовании: заявка вернулась к автору и пойдёт по кругу заново
  const effectiveStatus = status === 'REJECTED' ? 'ON_APPROVAL' : status;

  return {
    step: PURCHASE_PROGRESS_STAGES.findIndex((stage) => stage.value === effectiveStatus),
    total: PURCHASE_PROGRESS_STAGES.length,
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
