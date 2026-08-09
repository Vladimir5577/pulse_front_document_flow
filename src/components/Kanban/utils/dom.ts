const TASK_CLASS = 'kanban-task';
const PLACEHOLDER_ATTR = 'data-dnd-placeholder';

export function isTaskNode(node: Element): node is HTMLElement {
  return (
    node instanceof HTMLElement &&
    !node.hasAttribute(PLACEHOLDER_ATTR) &&
    node.classList.contains(TASK_CLASS)
  );
}

type TaskRefs = Record<string, HTMLElement | null>;
type ColumnRefs = Record<string, HTMLElement | null>;

export function getInsertPosition(params: {
  taskList: HTMLElement;
  sourceElement: HTMLElement;
  y: number;
}): { insertBefore: HTMLElement | null; shouldMove: boolean } {
  const { taskList, sourceElement, y } = params;
  const candidates: HTMLElement[] = [];

  for (const child of Array.from(taskList.children)) {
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
  const desiredIndex = lo;

  let sourceIndex = -1;
  let scanned = 0;
  for (const child of Array.from(taskList.children)) {
    if (child === sourceElement) {
      sourceIndex = scanned;
      break;
    }
    if (isTaskNode(child)) {
      scanned++;
    }
  }

  return { insertBefore, shouldMove: sourceIndex !== desiredIndex };
}

export function readOrderedIdsFromDOM(params: {
  columnIds: string[];
  taskRefs: TaskRefs;
  columnRefs: ColumnRefs;
}): Record<string, string[]> {
  const { columnIds, taskRefs, columnRefs } = params;
  const elementToId = new Map<Element, string>();

  for (const [id, element] of Object.entries(taskRefs)) {
    if (element) {
      elementToId.set(element, id);
    }
  }

  const result: Record<string, string[]> = {};
  for (const columnId of columnIds) {
    const columnElement = columnRefs[columnId];
    const taskList = columnElement?.querySelector<HTMLElement>('[data-task-list]');
    const ids: string[] = [];
    if (taskList) {
      for (const child of Array.from(taskList.children)) {
        if (!isTaskNode(child)) {
          continue;
        }
        const id = elementToId.get(child);
        if (typeof id === 'string') {
          ids.push(id);
        }
      }
    }
    result[columnId] = ids;
  }

  return result;
}
