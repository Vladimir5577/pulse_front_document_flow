'use client';

import { Chip } from '@heroui/react';

import { formatDateTime } from '@/lib/utils';
import type { UserListItem } from '@/types/features/users';

export type UsersTableColumnId =
  | 'id'
  | 'lastname'
  | 'firstname'
  | 'patronymic'
  | 'login'
  | 'phone'
  | 'profession'
  | 'createdAt'
  | 'lastSeenAt'
  | 'status';

interface UsersTableCellProps {
  columnId: UsersTableColumnId;
  user: UserListItem;
}

function formatCellValue(value: string | null | undefined): string {
  const normalized = value?.trim();
  if (!normalized || normalized === '-') {
    return '—';
  }

  return normalized;
}

function isEmptyCellValue(value: string | null | undefined): boolean {
  const normalized = value?.trim();
  return !normalized || normalized === '-';
}

export function UsersTableCell({ columnId, user }: UsersTableCellProps) {
  switch (columnId) {
    case 'id':
      return <span className="text-muted text-sm">{user.id}</span>;
    case 'lastname':
      return (
        <span
          className={`text-sm font-medium ${isEmptyCellValue(user.lastname) ? 'text-muted/50' : 'text-foreground'}`}
        >
          {formatCellValue(user.lastname)}
        </span>
      );
    case 'firstname':
      return (
        <span
          className={`text-sm ${isEmptyCellValue(user.firstname) ? 'text-muted/50' : 'text-foreground'}`}
        >
          {formatCellValue(user.firstname)}
        </span>
      );
    case 'patronymic':
      return (
        <span
          className={`text-sm ${isEmptyCellValue(user.patronymic) ? 'text-muted/50' : 'text-muted'}`}
        >
          {formatCellValue(user.patronymic)}
        </span>
      );
    case 'login':
      return (
        <span
          className={`text-sm ${isEmptyCellValue(user.patronymic) ? 'text-muted/50' : 'text-muted'}`}
        >
          {formatCellValue(user.login)}
        </span>
      );
    case 'phone':
      return (
        <span
          className={`text-sm ${isEmptyCellValue(user.phone) ? 'text-muted/50' : 'text-muted'}`}
        >
          {formatCellValue(user.phone)}
        </span>
      );
    case 'profession':
      return (
        <span
          className={`text-sm ${isEmptyCellValue(user.profession) ? 'text-muted/50' : 'text-muted'}`}
        >
          {formatCellValue(user.profession)}
        </span>
      );
    case 'createdAt':
      return (
        <span className="text-muted text-sm tabular-nums">
          {formatDateTime(user.createdAt)}
        </span>
      );
    case 'lastSeenAt':
      return (
        <span className="text-muted text-sm tabular-nums">
          {formatDateTime(user.lastSeenAt)}
        </span>
      );
    case 'status':
      return isEmptyCellValue(user.statusLabel) ? (
        <span className="text-muted text-sm">—</span>
      ) : (
        <Chip size="sm" variant="secondary" className="max-w-[160px] whitespace-normal">
          {user.statusLabel}
        </Chip>
      );
    default:
      return null;
  }
}
