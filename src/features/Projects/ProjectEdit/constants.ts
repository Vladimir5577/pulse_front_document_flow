/** Роли участника проекта (KanbanBoardMemberRole на бэкенде). */
export const KANBAN_MEMBER_ROLES = [
  { value: 'KANBAN_ADMIN', label: 'Администратор канбан' },
  { value: 'KANBAN_EDITOR', label: 'Редактор канбан' },
  { value: 'KANBAN_VIEWER', label: 'Наблюдатель канбан' },
] as const;

export const PROJECT_MUTATION_UNAVAILABLE =
  'Сохранение пока недоступно — API для редактирования проекта в разработке.';
