import type { KanbanTaskItem } from '@/types/global';

const TASK_CLASS = 'kanban-task';
const PLACEHOLDER_ATTR = 'data-dnd-placeholder';

export function isTaskNode(node: Element): node is HTMLElement {
  return (
    node instanceof HTMLElement &&
    !node.hasAttribute(PLACEHOLDER_ATTR) &&
    node.classList.contains(TASK_CLASS)
  );
}

type TaskRefs = Record<string, HTMLDivElement | null>;
type ColumnRefs = Record<number, HTMLDivElement | null>;
type ColumnItem = { id: number };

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

  let insertBefore: HTMLElement | null = null;
  for (const node of candidates) {
    const rect = node.getBoundingClientRect();
    if (y < rect.top + rect.height / 2) {
      insertBefore = node;
      break;
    }
  }

  const desiredIndex = insertBefore ? candidates.indexOf(insertBefore) : candidates.length;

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

export function readOrderFromDOM(params: {
  tasks: KanbanTaskItem[];
  columns: ColumnItem[];
  taskRefs: TaskRefs;
  columnRefs: ColumnRefs;
}): KanbanTaskItem[] {
  const { tasks, columns, taskRefs, columnRefs } = params;
  const result: KanbanTaskItem[] = [];
  const taskById = new Map(tasks.map((task) => [task.id, task]));
  const elementToId = new Map<Element, string>();

  for (const [id, element] of Object.entries(taskRefs)) {
    if (element) {
      elementToId.set(element, id);
    }
  }

  for (const column of columns) {
    const columnElement = columnRefs[column.id];
    const taskList = columnElement?.querySelector<HTMLElement>('[data-task-list]');
    if (!taskList) {
      continue;
    }
    for (const child of Array.from(taskList.children)) {
      if (!isTaskNode(child)) {
        continue;
      }
      const id = elementToId.get(child);
      if (typeof id !== 'string') {
        continue;
      }
      const task = taskById.get(id);
      if (!task) {
        continue;
      }
      result.push({ ...task, columnId: column.id });
    }
  }

  return result;
}
