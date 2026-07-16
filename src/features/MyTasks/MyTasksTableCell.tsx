'use client';

import { BarsAscendingAlignLeft, CircleCheck, CircleCheckFill } from '@gravity-ui/icons';
import { Chip } from '@heroui/react';

import { formatDayMonthHumanized, cn, DUE_DATE_WARNING_MS } from '@/lib/utils';
import { i18n } from '@/localization';
import type { MyTasksTableColumnId, MyTasksTableItem } from '@/types/features/myTasks';

export interface MyTasksTableCellProps {
  columnId: MyTasksTableColumnId;
  item: MyTasksTableItem;
  isClosed: boolean;
}

function getDueDateClassName(iso: string | null, isClosed: boolean): string {
  if (!iso || isClosed) return 'text-muted';
  const due = new Date(iso);
  if (Number.isNaN(due.getTime())) return 'text-muted';
  const msLeft = due.getTime() - Date.now();
  if (msLeft < 0) return 'text-danger font-semibold';
  if (msLeft <= DUE_DATE_WARNING_MS) return 'text-warning font-medium';
  return 'text-muted';
}

function statusLabel(status: string): string {
  const label = i18n(status);
  return label || status;
}

function PriorityChip({ priority }: { priority: string }) {
  const priorityColor =
    priority === 'high' ? 'danger' : priority === 'medium' ? 'warning' : 'default';
  const priorityBgColor =
    priority === 'high' ? 'bg-danger' : priority === 'medium' ? 'bg-warning' : 'bg-default';

  return (
    <Chip title="Приоритет" color={priorityColor} size="sm" variant="soft">
      <span
        className={cn(
          'mr-0.5 inline-flex size-3.5 shrink-0 items-center justify-center rounded-md',
          priority === 'low' ? 'text-foreground' : priorityBgColor,
        )}
        aria-label="Приоритет"
        title={i18n(priority)}
      >
        <BarsAscendingAlignLeft
          className={cn('size-2', priority === 'low' ? 'text-current' : 'text-white')}
        />
      </span>
      {i18n(priority)}
    </Chip>
  );
}

export function MyTasksTableCell({ columnId, item, isClosed }: MyTasksTableCellProps) {
  switch (columnId) {
    case 'title':
      return (
        <div className="flex min-w-0 items-start gap-2">
          {isClosed ? (
            <CircleCheckFill
              className="mt-0.5 size-4.5 shrink-0 text-success"
              aria-label="Выполнено"
            />
          ) : (
            <CircleCheck
              className="mt-0.5 size-4.5 shrink-0 text-muted"
              aria-hidden
            />
          )}
          <div className="min-w-0">
            <span
              className={cn(
                'text-sm font-medium',
                isClosed ? 'text-muted line-through' : 'text-foreground',
              )}
            >
              {item.title}
            </span>
            {item.kind === 'subtask' ? (
              <span className="mt-0.5 block text-xs text-muted">{item.cardTitle}</span>
            ) : null}
          </div>
        </div>
      );

    case 'type':
      return (
        <Chip size="sm" variant="secondary">
          {item.kind === 'card' ? 'Задача' : 'Подзадача'}
        </Chip>
      );

    case 'project':
      return (
        <div className="flex min-w-0 flex-col">
          <span className="text-sm text-foreground">{item.projectName}</span>
          {item.boardTitle ? (
            <span className="text-xs text-muted">{item.boardTitle}</span>
          ) : null}
        </div>
      );

    case 'column':
      return <span className="text-sm text-muted">{item.columnTitle || '—'}</span>;

    case 'dueDate': {
      if (item.kind === 'subtask') {
        return <span className="text-sm text-muted">—</span>;
      }
      if (!item.dueDate) {
        return <span className="text-sm text-muted">—</span>;
      }
      return (
        <span className={cn('text-sm', getDueDateClassName(item.dueDate, isClosed))}>
          {formatDayMonthHumanized(item.dueDate)}
        </span>
      );
    }

    case 'priority': {
      if (item.kind === 'subtask') {
        return (
          <Chip size="sm" variant="secondary">
            {statusLabel(item.status)}
          </Chip>
        );
      }

      if (!item.priority) {
        return <span className="text-sm text-muted">—</span>;
      }

      return <PriorityChip priority={item.priority} />;
    }

    default:
      return null;
  }
}
