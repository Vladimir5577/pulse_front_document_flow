import type {
  PurchaseApproverKind,
  PurchaseRouteStep,
  PurchaseRouteStepPayload,
  PurchaseStepPurpose,
} from '@/types/features/purchases';

/** Значение селектора «кто подписывает» для слота профильных замов. */
export const APPROVERS_SLOT = 'APPROVERS_SLOT';

/**
 * Шаг маршрута в редакторе.
 *
 * Параллельность здесь — галочка «вместе с предыдущим», а не номер позиции:
 * админ переставляет и вставляет шаги, и номера при этом должны считаться сами.
 * В номера список превращается один раз, при отправке.
 */
export interface RouteDraftStep {
  /** Ключ строки: у несохранённого шага id ещё нет, а React нужен стабильный. */
  key: string;
  approverKind: PurchaseApproverKind;
  roleCode: string | null;
  purpose: PurchaseStepPurpose;
  /** Пусто — заголовок берётся из названия роли. */
  title: string;
  requiresFileType: string | null;
  /** Одна позиция с предыдущим шагом: подписи собираются параллельно. */
  isParallel: boolean;
}

let lastKey = 0;
const nextKey = (): string => `step-${++lastKey}`;

export const isSlot = (step: RouteDraftStep): boolean => step.approverKind === 'USER';

export const toDraft = (steps: PurchaseRouteStep[]): RouteDraftStep[] =>
  steps.map((step, index) => ({
    key: nextKey(),
    approverKind: step.approverKind,
    roleCode: step.roleCode,
    purpose: step.purpose,
    title: step.title ?? '',
    requiresFileType: step.requiresFileType,
    isParallel: index > 0 && step.position === steps[index - 1].position,
  }));

export const makeStep = (approverKind: PurchaseApproverKind): RouteDraftStep => ({
  key: nextKey(),
  approverKind,
  roleCode: null,
  purpose: 'SIGN_OFF',
  title: '',
  requiresFileType: null,
  isParallel: false,
});

/**
 * Номера этапов по галочкам «вместе с предыдущим». У параллельных шагов номер
 * общий — именно так модуль понимает, что ждёт обе подписи.
 */
export const positionsOf = (steps: RouteDraftStep[]): number[] => {
  let position = 0;

  return steps.map((step, index) => {
    if (index === 0 || !step.isParallel) {
      position += 1;
    }

    return position;
  });
};

export const toPayload = (steps: RouteDraftStep[]): PurchaseRouteStepPayload[] => {
  const positions = positionsOf(steps);

  return steps.map((step, index) => {
    const title = step.title.trim() === '' ? null : step.title.trim();

    // У слота нет ни роли, ни назначения: подписантов назначит директор, и
    // подписывают они как обычные согласанты.
    if (isSlot(step)) {
      return { position: positions[index], approverKind: 'USER' as const, title };
    }

    return {
      position: positions[index],
      approverKind: 'ROLE' as const,
      roleCode: step.roleCode,
      purpose: step.purpose,
      title,
      requiresFileType: step.requiresFileType,
    };
  });
};

/** Переставить шаг на одну строку. Порядок и есть маршрут. */
export const moveStep = (steps: RouteDraftStep[], index: number, direction: -1 | 1): RouteDraftStep[] => {
  const next = [...steps];
  const target = index + direction;
  [next[index], next[target]] = [next[target], next[index]];

  // Первый шаг ни с чем не параллелится: с ним не с чем идти вместе.
  return next.map((step, position) => (position === 0 ? { ...step, isParallel: false } : step));
};

/**
 * Чем маршрут сломает модуль. Зеркало правил бэкенда: он всё равно проверит, но
 * админу лучше узнать это до нажатия «Сохранить», а не из тоста с кодом ошибки.
 */
export const describeProblems = (steps: RouteDraftStep[]): string[] => {
  if (steps.length === 0) {
    return ['Маршрут пустой: нужен хотя бы один шаг, иначе заявку этого вида не подать.'];
  }

  const positions = positionsOf(steps);
  const problems: string[] = [];

  if (steps.some((step) => !isSlot(step) && step.roleCode === null)) {
    problems.push('Не у всех шагов выбрана роль: такой шаг некому подписать.');
  }

  const slotIndex = steps.findIndex(isSlot);
  if (steps.filter(isSlot).length > 1) {
    problems.push('Слот профильных замов может быть только один.');
  } else if (slotIndex >= 0) {
    const triageIndex = steps.findIndex((step) => !isSlot(step) && step.purpose === 'TRIAGE');
    if (triageIndex < 0 || positions[triageIndex] >= positions[slotIndex]) {
      problems.push(
        'Слот замов должен стоять позже разбора: назначает их директор на разборе, '
        + 'и раньше него назначать некуда.',
      );
    }
  }

  return problems;
};
