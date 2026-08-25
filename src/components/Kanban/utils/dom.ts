const TASK_CLASS = 'kanban-task';
const PLACEHOLDER_ATTR = 'data-kanban-placeholder';
const FLIP_MS = 200;
const FLIP_EASING = 'cubic-bezier(0.22, 1, 0.36, 1)';

function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Визуальные top карточек до мутации DOM — для FLIP вместо Motion layout. */
export function captureTaskTops(
  lists: Array<HTMLElement | null | undefined>,
  exclude?: HTMLElement | null,
): Map<HTMLElement, number> {
  const tops = new Map<HTMLElement, number>();
  if (prefersReducedMotion()) {
    return tops;
  }

  const seen = new Set<HTMLElement>();
  const vh = window.innerHeight;
  for (const list of lists) {
    if (!list || seen.has(list)) continue;
    seen.add(list);
    for (const child of list.children) {
      if (child === exclude || !isTaskNode(child)) continue;
      const rect = child.getBoundingClientRect();
      if (rect.height === 0 || rect.bottom < -80 || rect.top > vh + 80) continue;
      tops.set(child, rect.top);
    }
  }
  return tops;
}

export function playTaskFlip(first: Map<HTMLElement, number>): void {
  if (first.size === 0) {
    return;
  }

  const plays: Array<[HTMLElement, number]> = [];
  for (const [el, visualTop] of first) {
    if (!el.isConnected) continue;
    for (const anim of el.getAnimations()) anim.cancel();
    el.style.transform = '';
    const dy = visualTop - el.getBoundingClientRect().top;
    if (Math.abs(dy) < 1) continue;
    plays.push([el, dy]);
  }
  for (const [el, dy] of plays) {
    el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], {
      duration: FLIP_MS,
      easing: FLIP_EASING,
    });
  }
}

export function flipTasks(
  lists: Array<HTMLElement | null | undefined>,
  exclude: HTMLElement | null | undefined,
  mutate: () => void,
): void {
  const first = captureTaskTops(lists, exclude);
  mutate();
  playTaskFlip(first);
}

export function isTaskNode(node: Element): node is HTMLElement {
  return (
    node instanceof HTMLElement &&
    !node.hasAttribute(PLACEHOLDER_ATTR) &&
    node.classList.contains(TASK_CLASS)
  );
}

type TaskRefs = Record<string, HTMLElement | null>;
type ColumnRefs = Record<string, HTMLElement | null>;

/**
 * Куда переставить наш placeholder под указателем. Сам перетаскиваемый элемент
 * в DOM не двигается (он под курсором через position:fixed), поэтому из
 * кандидатов исключаем и его, и placeholder.
 */
export function getPlaceholderInsertPosition(params: {
  taskList: HTMLElement;
  sourceElement: HTMLElement;
  placeholder: HTMLElement;
  y: number;
}): { insertBefore: HTMLElement | null; shouldMove: boolean } {
  const { taskList, sourceElement, placeholder, y } = params;
  const candidates: HTMLElement[] = [];
  // Один проход: собираем кандидатов и попутно находим текущий индекс placeholder.
  let placeholderIndex = -1;

  for (const child of taskList.children) {
    if (child === placeholder) {
      placeholderIndex = candidates.length;
      continue;
    }
    if (child === sourceElement) {
      continue;
    }
    if (isTaskNode(child)) {
      candidates.push(child);
    }
  }

  // Binary search — O(log n) layout reads вместо getBoundingClientRect на каждую карточку.
  let lo = 0;
  let hi = candidates.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    const rect = candidates[mid].getBoundingClientRect();
    if (y < rect.top + rect.height / 2) {
      hi = mid;
    } else {
      lo = mid + 1;
    }
  }

  const insertBefore = lo < candidates.length ? candidates[lo] : null;

  // Не дёргать DOM, если placeholder уже стоит на нужном месте.
  return { insertBefore, shouldMove: placeholderIndex !== lo };
}

/**
 * Итоговый порядок: все карточки в DOM-порядке, источник — не там, где его
 * элемент (он не двигался), а в слоте placeholder-а.
 */
export function readOrderedIdsFromDOM(params: {
  columnIds: string[];
  taskRefs: TaskRefs;
  columnRefs: ColumnRefs;
  sourceId: string;
  sourceElement: HTMLElement;
  placeholder: HTMLElement;
}): Record<string, string[]> | null {
  const { columnIds, taskRefs, columnRefs, sourceId, sourceElement, placeholder } = params;
  const elementToId = new Map<Element, string>();

  for (const [id, element] of Object.entries(taskRefs)) {
    if (element) {
      elementToId.set(element, id);
    }
  }

  const prev: Record<string, string[]> = {};
  const next: Record<string, string[]> = {};
  let placeholderFound = false;

  for (const columnId of columnIds) {
    const columnElement = columnRefs[columnId];
    const taskList = columnElement?.querySelector<HTMLElement>('[data-task-list]');
    const prevIds: string[] = [];
    const nextIds: string[] = [];
    let placeholderSlot = -1;

    if (taskList) {
      for (const child of Array.from(taskList.children)) {
        if (child === placeholder) {
          placeholderSlot = nextIds.length;
          continue;
        }
        if (!isTaskNode(child)) {
          continue;
        }
        const id = elementToId.get(child);
        if (typeof id !== 'string') {
          continue;
        }
        prevIds.push(id);
        if (child !== sourceElement) {
          nextIds.push(id);
        }
      }
    }

    if (placeholderSlot !== -1) {
      nextIds.splice(placeholderSlot, 0, sourceId);
      placeholderFound = true;
    }

    prev[columnId] = prevIds;
    next[columnId] = nextIds;
  }

  if (!placeholderFound) {
    return null;
  }

  for (const columnId of columnIds) {
    const a = prev[columnId] ?? [];
    const b = next[columnId] ?? [];
    if (a.length !== b.length) {
      return next;
    }
    for (let i = 0; i < a.length; i++) {
      if (a[i] !== b[i]) {
        return next;
      }
    }
  }

  return null;
}
