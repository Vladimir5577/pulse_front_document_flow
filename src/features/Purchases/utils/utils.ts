export type PurchaseChipColor = 'default' | 'accent' | 'success' | 'warning' | 'danger';

/** Кнопка решения: «Что сделать: Кто». Автор всегда «Заявитель».
 *  Именная задача из пула (зам) — роль пула, не ФИО: «Согласовать: Профильный зам».
 *  «Оплачено» — на этапе оплаты и у финансового директора. Подпись прямо перед
 *  оплатой («Готов к оплате» у директора) — «Передать в оплату». */
export function purchaseDecisionActionLabel(
  purpose: string | undefined,
  title: string | undefined,
  assignmentType?: string,
  poolLabel?: string | null,
  roleCode?: string | null,
  nextPurpose?: string,
): string {
  const who = assignmentType === 'AUTHOR' ? 'Заявитель' : poolLabel?.trim() || title?.trim() || '';
  const action =
    purpose === 'PAYMENT' ? 'Оплачено'
      : purpose === 'DELIVERY' ? 'Подтвердить получение'
        : purpose === 'TRIAGE' ? 'Разобрать заявку'
          : nextPurpose === 'PAYMENT' ? 'Передать в оплату'
            : roleCode === 'FINANCE_DIRECTOR' ? 'Оплачено'
              : 'Согласовать';
  return who ? `${action}: ${who}` : action;
}

/** Назначение этапа, который пойдёт после моего (пропущенные не в счёт). */
export function nextStagePurpose(
  stages: ReadonlyArray<{ position: number; purpose: { value: string }; status: { value: string } }>,
  current: { position: number } | null | undefined,
): string | undefined {
  if (!current) {
    return undefined;
  }
  return stages
    .filter((stage) => stage.position > current.position && stage.status.value !== 'SKIPPED')
    .sort((a, b) => a.position - b.position)[0]?.purpose.value;
}

/**
 * Заявка ждёт подпись директора сразу перед оплатой.
 * В ленте это «Согласование, Директор» (сейчас 5-й шаг). Номер шага не якорь:
 * маршрут переставляют, признак — роль и следующий этап.
 */
export function isDirectorPayHandoff(purchase: {
  actions: { activeTaskId: number | null };
  stages: ReadonlyArray<{
    position: number;
    purpose: { value: string };
    status: { value: string };
    tasks: ReadonlyArray<{ id: number; approverRole: { value: string | null } | null }>;
  }>;
}): boolean {
  const taskId = purchase.actions.activeTaskId;
  if (taskId == null) {
    return false;
  }
  const stage = purchase.stages.find((item) => item.tasks.some((task) => task.id === taskId));
  if (!stage || stage.purpose.value !== 'SIGN_OFF') {
    return false;
  }
  const task = stage.tasks.find((item) => item.id === taskId);
  return task?.approverRole?.value === 'DIRECTOR' && nextStagePurpose(purchase.stages, stage) === 'PAYMENT';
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
