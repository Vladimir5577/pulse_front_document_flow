import { KANBAN_MEMBER_ROLES } from '@/features/Projects/ProjectEdit/constants';

export { showRightsDeniedModal } from '@/features/Projects/modals/RightsDeniedModal';

/** Действия с досками проекта в Kanban. */
export const KANBAN_BOARD_ACTIONS = ['board_add', 'board_edit', 'board_delete'] as const;

/** Действия с колонками доски в Kanban. */
export const KANBAN_COLUMN_ACTIONS = ['column_add', 'column_edit', 'column_delete'] as const;

/** Действия с карточками доски в Kanban. */
export const KANBAN_CARD_ACTIONS = [
  'card_add',
  'card_edit',
  'card_delete',
  'card_comments_add',
  'card_comments_edit',
  'card_comments_delete',
] as const;

/** Действия с метками доски в Kanban. */
export const KANBAN_LABEL_ACTIONS = ['label_delete'] as const;

/** Действия с участниками проекта (добавление — только админ, как ProjectMemberService на бэкенде). */
export const KANBAN_MEMBER_ACTIONS = ['member_add'] as const;

export type KanbanBoardAction = (typeof KANBAN_BOARD_ACTIONS)[number];
export type KanbanColumnAction = (typeof KANBAN_COLUMN_ACTIONS)[number];
export type KanbanCardAction = (typeof KANBAN_CARD_ACTIONS)[number];
export type KanbanLabelAction = (typeof KANBAN_LABEL_ACTIONS)[number];
export type KanbanMemberAction = (typeof KANBAN_MEMBER_ACTIONS)[number];
export type KanbanAction =
  | KanbanBoardAction
  | KanbanColumnAction
  | KanbanCardAction
  | KanbanLabelAction
  | KanbanMemberAction;

export type KanbanMemberRole = (typeof KANBAN_MEMBER_ROLES)[number]['value'];

const ROLE_LEVEL: Record<KanbanMemberRole, number> = {
  KANBAN_VIEWER: 1,
  KANBAN_EDITOR: 2,
  KANBAN_ADMIN: 3,
};

/** Минимальная роль для действия (иерархия как в `KanbanService::requireRole` на бэкенде). */
const ACTION_MIN_ROLE: Record<KanbanAction, KanbanMemberRole> = {
  board_add: 'KANBAN_ADMIN',
  board_edit: 'KANBAN_ADMIN',
  board_delete: 'KANBAN_ADMIN',
  column_add: 'KANBAN_ADMIN',
  column_edit: 'KANBAN_EDITOR',
  column_delete: 'KANBAN_ADMIN',
  card_add: 'KANBAN_EDITOR',
  card_edit: 'KANBAN_EDITOR',
  card_delete: 'KANBAN_ADMIN',
  card_comments_add: 'KANBAN_VIEWER',
  card_comments_edit: 'KANBAN_VIEWER',
  card_comments_delete: 'KANBAN_VIEWER',
  label_delete: 'KANBAN_ADMIN',
  member_add: 'KANBAN_ADMIN',
};

function isKanbanMemberRole(role: string): role is KanbanMemberRole {
  return KANBAN_MEMBER_ROLES.some((item) => item.value === role);
}

export function isActionAllowed(
  action: KanbanAction,
  userRole: string | undefined | null,
): boolean {
  if (!userRole || !isKanbanMemberRole(userRole)) {
    return false;
  }

  const minRole = ACTION_MIN_ROLE[action];
  return ROLE_LEVEL[userRole] >= ROLE_LEVEL[minRole];
}
