import { KANBAN_MEMBER_ROLES } from '@/features/Projects/ProjectEdit/constants';
import { setRightsDeniedModalOpen } from '@/redux/projects/projectsSlice';
import { store } from '@/redux/store';

/** Действия с досками проекта в Kanban. */
export const KANBAN_BOARD_ACTIONS = ['board_add', 'board_edit', 'board_delete'] as const;

export type KanbanBoardAction = (typeof KANBAN_BOARD_ACTIONS)[number];

export type KanbanMemberRole = (typeof KANBAN_MEMBER_ROLES)[number]['value'];

const ROLE_LEVEL: Record<KanbanMemberRole, number> = {
  KANBAN_VIEWER: 1,
  KANBAN_EDITOR: 2,
  KANBAN_ADMIN: 3,
};

/** Минимальная роль для действия (иерархия как в `KanbanService::requireRole` на бэкенде). */
const BOARD_ACTION_MIN_ROLE: Record<KanbanBoardAction, KanbanMemberRole> = {
  board_add: 'KANBAN_ADMIN',
  board_edit: 'KANBAN_ADMIN',
  board_delete: 'KANBAN_ADMIN',
};

function isKanbanMemberRole(role: string): role is KanbanMemberRole {
  return KANBAN_MEMBER_ROLES.some((item) => item.value === role);
}

export function isActionAllowed(
  action: KanbanBoardAction,
  userRole: string | undefined | null,
): boolean {
  if (!userRole || !isKanbanMemberRole(userRole)) {
    return false;
  }

  const minRole = BOARD_ACTION_MIN_ROLE[action];
  return ROLE_LEVEL[userRole] >= ROLE_LEVEL[minRole];
}

export function showRightsDeniedModal(isOpen: boolean): void {
  store.dispatch(setRightsDeniedModalOpen(isOpen));
}
