/** Карточка в `GET /spa/api/kanban/assigned-to-me` → assignedCards[].boards[].columns[].cards[]. */
export interface AssignedCard {
  id: number;
  title: string;
  priority: string | null;
  dueDate: string | null;
  borderColor: string | null;
}

export interface AssignedColumn {
  id: number;
  title: string;
  cards: AssignedCard[];
}

export interface AssignedBoard {
  id: number;
  title: string;
  columns: AssignedColumn[];
}

export interface AssignedProject {
  id: number;
  name: string;
  boards: AssignedBoard[];
}

/** Подзадача в `GET /spa/api/kanban/assigned-to-me` → assignedSubtasks[]. */
export interface AssignedSubtask {
  id: number;
  title: string;
  status: string;
  card: { id: number; title: string };
  column: { id: number; title: string };
  board: { id: number; title: string };
  project: { id: number; name: string };
}

/** Ответ `GET /spa/api/kanban/assigned-to-me`. */
export interface AssignedToMeResponse {
  assignedCards: AssignedProject[];
  assignedSubtasks: AssignedSubtask[];
}

/** Query `status`: open | closed (по умолчанию open). */
export type MyTasksStatusFilter = 'open' | 'closed';

/** Плоская строка таблицы задач (развёрнутое дерево assignedCards). */
export interface MyTaskRow {
  id: number;
  title: string;
  priority: string | null;
  dueDate: string | null;
  columnId: number;
  columnTitle: string;
  boardId: number;
  boardTitle: string;
  projectId: number;
  projectName: string;
}

export type MyTasksTableColumnId =
  | 'title'
  | 'priority'
  | 'project'
  | 'column'
  | 'dueDate'
  | 'type';

/** Унифицированная строка таблицы «Мои задачи» (карточка или подзадача). */
export type MyTasksTableItem =
  | {
      rowId: string;
      kind: 'card';
      id: number;
      title: string;
      priority: string | null;
      dueDate: string | null;
      columnTitle: string;
      boardId: number;
      boardTitle: string;
      projectId: number;
      projectName: string;
      cardId: number;
    }
  | {
      rowId: string;
      kind: 'subtask';
      id: number;
      title: string;
      status: string;
      cardId: number;
      cardTitle: string;
      columnTitle: string;
      boardId: number;
      boardTitle: string;
      projectId: number;
      projectName: string;
    };

export interface MyTasksState {
  assignedCards: AssignedProject[];
  assignedSubtasks: AssignedSubtask[];
  statusFilter: MyTasksStatusFilter;
  loading: boolean;
  error: string | null;
}
