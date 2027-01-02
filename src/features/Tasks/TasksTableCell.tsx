'use client';

import { BarsAscendingAlignLeft } from '@gravity-ui/icons';
import { Chip } from '@heroui/react';

import { TasksCompleteToggle } from '@/features/Tasks/TasksCompleteToggle';
import { collaborantName } from '@/features/Tasks/useTaskCollaborants';
import { durationPair, formatDayMonthHumanized, cn, DUE_DATE_WARNING_MS } from '@/lib/utils';
import { i18n } from '@/localization';
import type { TaskListItem, TasksTableColumnId } from '@/types/features/tasks';

export interface TasksTableCellProps {
  columnId: TasksTableColumnId;
  item: TaskListItem;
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

function PriorityChip({ priority }: { priority: string }) {
  const priorityColor =
    priority === 'high' ? 'danger' : priority === 'medium' ? 'warning' : 'default';
  const priorityClassName =
    priority === 'high'
      ? 'bg-danger text-danger-foreground'
      : priority === 'medium'
        ? 'bg-warning text-warning-foreground'
        : 'bg-default text-default-foreground';

  return (
    <Chip title="Приоритет" color={priorityColor} size="sm" variant="soft">
      <span
        className={cn(
          'mr-0.5 inline-flex size-3.5 shrink-0 items-center justify-center rounded-md',
          priority === 'low' ? 'text-foreground' : priorityClassName,
        )}
        aria-label="Приоритет"
        title={i18n(priority)}
      >
        <BarsAscendingAlignLeft className="size-2" />
      </span>
      {i18n(priority)}
    </Chip>
  );
}

export function TasksTableCell({ columnId, item }: TasksTableCellProps) {
  const isClosed = item.completedAt != null;
  switch (columnId) {
    case 'title':
      return (
        <div className="flex min-w-0 items-center gap-2">
          <TasksCompleteToggle item={item} isClosed={isClosed} />
          <div className="min-w-0">
            <span
              className={cn(
                'text-sm font-medium group-hover:underline group-hover:underline-offset-2',
                isClosed ? 'text-muted line-through' : 'text-foreground',
              )}
            >
              {item.title}
            </span>
            {item.parentId != null ? (
              <span className="mt-0.5 block text-xs text-muted">{item.parentTitle}</span>
            ) : null}
          </div>
        </div>
      );

    case 'assignee': {
      const names = (item.assignees ?? []).map(collaborantName).filter(Boolean).join(', ');
      return (
        <span className="text-sm text-muted" title={names || undefined}>
          {names || '—'}
        </span>
      );
    }

    case 'type':
      return (
        <Chip size="sm" variant="secondary">
          {item.parentId == null ? 'Задача' : 'Подзадача'}
        </Chip>
      );

    case 'project':
      return (
        <div className="flex min-w-0 flex-col">
          <span className="text-sm text-foreground">{item.project.name}</span>
          {item.board.title ? (
            <span className="text-xs text-muted">{item.board.title}</span>
          ) : null}
        </div>
      );

    case 'column':
      return <span className="text-sm text-muted">{item.column.title || '—'}</span>;

    case 'time': {
      const label = durationPair(item.loggedMinutes ?? 0, item.estimateMinutes);
      if (!label) return <span className="text-sm text-muted">—</span>;
      const [spent, planned] = label.split(' / ');
      return (
        <span className="text-sm text-muted" title={`Время записано: ${spent}, Время запланировано: ${planned}`}>
          {label}
        </span>
      );
    }

    case 'dueDate': {
      if (!item.dueDate) {
        return <span className="text-sm text-muted">—</span>;
      }
      return (
        <span className={cn('text-sm', getDueDateClassName(item.dueDate, isClosed))}>
          {formatDayMonthHumanized(item.dueDate)}
        </span>
      );
    }

    case 'createdAt':
      return <span className="text-sm text-muted">{formatDayMonthHumanized(item.createdAt)}</span>;

    case 'completedAt':
      return (
        <span className="text-sm text-muted">
          {item.completedAt ? formatDayMonthHumanized(item.completedAt) : '—'}
        </span>
      );

    case 'priority': {
      if (item.parentId != null || !item.priority) {
        return <span className="text-sm text-muted">—</span>;
      }

      return <PriorityChip priority={item.priority} />;
    }

    default:
      return null;
  }
}
