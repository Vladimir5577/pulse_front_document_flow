import type {
  AssignedProject,
  AssignedSubtask,
  MyTasksTableItem,
} from '@/types/features/myTasks';

/** Плоский список строк таблицы: карточки + подзадачи. */
export function buildMyTasksTableItems(
  projects: AssignedProject[],
  subtasks: AssignedSubtask[],
): MyTasksTableItem[] {
  const items: MyTasksTableItem[] = [];

  for (const project of projects) {
    for (const board of project.boards ?? []) {
      for (const column of board.columns ?? []) {
        for (const card of column.cards ?? []) {
          items.push({
            rowId: `card-${card.id}`,
            kind: 'card',
            id: card.id,
            title: card.title,
            priority: card.priority,
            dueDate: card.dueDate,
            columnTitle: column.title,
            boardId: board.id,
            boardTitle: board.title,
            projectId: project.id,
            projectName: project.name,
            cardId: card.id,
          });
        }
      }
    }
  }

  for (const subtask of subtasks) {
    items.push({
      rowId: `subtask-${subtask.id}`,
      kind: 'subtask',
      id: subtask.id,
      title: subtask.title,
      status: subtask.status,
      cardId: subtask.card.id,
      cardTitle: subtask.card.title,
      columnTitle: subtask.column.title,
      boardId: subtask.board.id,
      boardTitle: subtask.board.title,
      projectId: subtask.project.id,
      projectName: subtask.project.name,
    });
  }

  return items;
}
