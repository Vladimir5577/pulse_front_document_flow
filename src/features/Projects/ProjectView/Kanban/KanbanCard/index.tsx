'use client';

import { Calendar, Comment } from '@gravity-ui/icons';
import { Avatar, Chip, ProgressBar } from '@heroui/react';
import type { BoardCard } from '@/types/features/projects';
import type { OpenCardMenu } from './KanbanCardMenu';
import type { OpenStickerMenu } from '../KanbanSticker/KanbanStickerMenu';
import type { OpenStickerDueDate } from '../KanbanSticker/KanbanStickerMenuDueDate';
import type { OpenStickerLabels } from '../KanbanSticker/KanbanStickerMenuLabels';
import type { OpenStickerPriority } from '../KanbanSticker/KanbanStickerMenuPriority';
import type { OpenStickerUserAssignee } from '../KanbanSticker/KanbanStickerMenuUserAssign';
import { Kanban } from '@heroui-pro/react';
import { i18n } from '@/localization';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { openBoardCard } from '@/redux/projects/projectsThunkCards';
import { resolveColor } from '../../../utils/columnColor';
import { CARD_BORDER_COLOR_SWATCH } from './CardColorPalette';
import { KanbanCardMenuTrigger } from './KanbanCardMenuTrigger';
import { AddStickerTrigger } from './AddStickerTrigger';
import { memo, useRef } from 'react';
import { formatDayMonthTimeHumanized, formatDateTimeHumanized, cn } from '@/lib/utils';

const DUE_DATE_WARNING_MS = 3 * 24 * 60 * 60 * 1000; // 3 дня

function getDueDateClassName(iso: string): string {
  const due = new Date(iso);
  if (Number.isNaN(due.getTime())) return 'text-muted';

  const msLeft = due.getTime() - Date.now();
  if (msLeft < 0) return 'text-danger font-bold';
  if (msLeft <= DUE_DATE_WARNING_MS) return 'text-warning';
  return 'text-muted';
}

function resolveCardBorderColor(borderColor: string | null): string | undefined {
  if (!borderColor) return undefined;
  return CARD_BORDER_COLOR_SWATCH[borderColor];
}

export const KanbanCard = memo(function KanbanCard({
  task,
  onOpenCardMenu,
  onOpenStickerMenu,
  onOpenStickerUserAssignee,
  onOpenStickerDueDate,
  onOpenStickerPriority,
  onOpenStickerLabels,
  openLabelsCardId = null,
}: {
  task: BoardCard;
  onOpenCardMenu: OpenCardMenu;
  onOpenStickerMenu: OpenStickerMenu;
  onOpenStickerUserAssignee: OpenStickerUserAssignee;
  onOpenStickerDueDate: OpenStickerDueDate;
  onOpenStickerPriority: OpenStickerPriority;
  onOpenStickerLabels: OpenStickerLabels;
  /** Пока открыт попап меток — якорь остаётся в DOM даже после снятия всех меток. */
  openLabelsCardId?: number | null;
}) {
  const dispatch = useAppDispatch();
  const labelsAnchorRef = useRef<HTMLSpanElement>(null);
  const editingCardId = useAppSelector((state) => state.projects.cardView.cardId);
  const isEditing = editingCardId === task.id;

  const priorityColor =
    task.priority === 'high' ? 'danger' : task.priority === 'medium' ? 'warning' : 'default';
  const squareColor =
    task.priority === 'high'
      ? 'bg-danger'
      : task.priority === 'medium'
        ? 'bg-warning'
        : 'bg-default';

  const handleOpen = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    if (
      target.closest('[data-kanban-card-menu]') ||
      target.closest('[data-kanban-card-menu-popover]') ||
      target.closest('[data-kanban-card-assignee-trigger]') ||
      target.closest('[data-kanban-card-due-date-trigger]') ||
      target.closest('[data-kanban-card-priority-trigger]') ||
      target.closest('[data-kanban-card-labels-trigger]') ||
      target.closest('[data-kanban-card-sticker]') ||
      target.closest('[data-kanban-card-sticker-popover]') ||
      target.closest('[data-slot=kanban-drag-handle]')
    ) {
      return;
    }
    void dispatch(openBoardCard(task.id));
  };

  const borderColor = resolveCardBorderColor(task.borderColor);
  const showStickerLabel =
    !task.priority && task.labels.length === 0 && task.assignees.length === 0;
  const showLabelsAnchor = task.labels.length > 0 || openLabelsCardId === task.id;

  const openLabelsPopover = () => {
    const anchor = labelsAnchorRef.current;
    if (!anchor) return;
    onOpenStickerLabels({ id: task.id, title: task.title }, anchor);
  };

  return (
    <div
      className="group/card flex cursor-pointer flex-col gap-1 rounded-l-sm border-l-5 border-l-transparent p-3"
      style={borderColor ? { borderLeftColor: borderColor } : undefined}
      onClick={handleOpen}
    >
      <Kanban.DragHandle aria-label="Переместить задачу" />
      <div className="flex min-w-0 items-start gap-2 overflow-hidden">
        {task.priority && <span className={`mt-1 size-2.5 shrink-0 rounded-lg ${squareColor}`} />}
        <span
          className={cn(
            'line-clamp-3 min-w-0 flex-1 overflow-hidden leading-snug',
            isEditing ? 'underline underline-offset-2' : 'text-foreground',
          )}
        >
          {task.title} <span className="hidden">({task.position})</span>
        </span>
        <KanbanCardMenuTrigger task={task} onOpenCardMenu={onOpenCardMenu} />
      </div>
      {(task.checklistTotal > 0 || task.commentsCount > 0 || task.dueDate) && (
        <div className="flex items-center justify-between gap-2">
          {task.checklistTotal > 0 && (
            <div title={`Подзадачи: выполнение ${task.checklistDone} из ${task.checklistTotal}`} className="flex min-w-0 flex-1 items-center gap-2">
              <ProgressBar
                aria-label="Прогресс подзадач"
                className="min-w-0 flex-1"
                size="sm"
                value={Math.round((task.checklistDone / task.checklistTotal) * 100)}
              >
                <ProgressBar.Track>
                  <ProgressBar.Fill />
                </ProgressBar.Track>
              </ProgressBar>
              <span className="text-muted shrink-0 text-xs">
                {task.checklistDone}/{task.checklistTotal}
              </span>
            </div>
          )}
          <div className="flex shrink-0 items-center gap-3">
            {task.commentsCount > 0 && (
              <span title="Количество комментариев" className="text-muted flex items-center gap-1 text-xs">
                <Comment className="size-3" />
                {task.commentsCount}
              </span>
            )}
            {task.dueDate && (
              <span
                className={cn(
                  'inline-flex shrink-0 cursor-pointer items-center gap-1 text-xs',
                  getDueDateClassName(task.dueDate),
                )}
                data-kanban-card-due-date-trigger=""
                title={`Срок выполнения: ${formatDateTimeHumanized(task.dueDate)}`}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenStickerDueDate({ id: task.id, title: task.title }, e.currentTarget);
                }}
              >
                <Calendar className="size-3" />
                {formatDayMonthTimeHumanized(task.dueDate)}
              </span>
            )}
          </div>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-1.5 relative">
        {task.priority ? (
          <span
            className="inline-flex shrink-0"
            data-kanban-card-priority-trigger=""
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onOpenStickerPriority({ id: task.id, title: task.title }, e.currentTarget);
            }}
          >
            <Chip
              title="Приоритет"
              className="cursor-pointer"
              color={priorityColor as 'danger' | 'warning' | 'default'}
              size="sm"
              variant="soft"
            >
              {i18n(task.priority)}
            </Chip>
          </span>
        ) : null}
        {showLabelsAnchor ? (
          <span
            ref={labelsAnchorRef}
            aria-hidden
            className="inline-block size-px shrink-0 absolute top-0 left-0"
            data-kanban-card-labels-anchor=""
          />
        ) : null}
        {task.labels.map((label) => (
          <span
            key={label.id}
            className="inline-flex shrink-0"
            data-kanban-card-labels-trigger=""
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              openLabelsPopover();
            }}
          >
            <Chip
              title="Метка"
              className="text-background cursor-pointer border-0 font-medium"
              size="sm"
              variant="secondary"
              style={{ backgroundColor: resolveColor(label.color) }}
            >
              {label.name}
            </Chip>
          </span>
        ))}
        {task.assignees.length > 0 ? (
          <span className="inline-flex shrink-0">
            {task.assignees.map((a) => (
              <span
                key={a.id}
                className="cursor-pointer"
                data-kanban-card-assignee-trigger=""
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenStickerUserAssignee({ id: task.id }, e.currentTarget);
                }}
              >
                <Avatar title={a.name} className="ring-background size-5 ring-2" size="sm">
                  {a.avatarUrl ? <Avatar.Image alt={a.name} src={a.avatarUrl} /> : null}
                  <Avatar.Fallback>{a.name[0]}</Avatar.Fallback>
                </Avatar>
              </span>
            ))}
          </span>
        ) : null}
        <AddStickerTrigger
          task={task}
          showStickerLabel={showStickerLabel}
          onOpenStickerMenu={onOpenStickerMenu}
        />
      </div>
      {/*{task.description && (*/}
      {/*  <p className="text-muted line-clamp-2 text-xs">{task.description}</p>*/}
      {/*)}*/}
    </div>
  );
});
