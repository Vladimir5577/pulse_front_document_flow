/** Роли участника проекта (KanbanBoardMemberRole на бэкенде). */
export const KANBAN_MEMBER_ROLES = [
  { value: 'KANBAN_ADMIN', label: 'Администратор канбан' },
  { value: 'KANBAN_EDITOR', label: 'Редактор канбан' },
  { value: 'KANBAN_VIEWER', label: 'Наблюдатель канбан' },
] as const;
