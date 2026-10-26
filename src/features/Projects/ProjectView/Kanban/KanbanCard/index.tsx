'use client';

import { BarsAscendingAlignLeft, Calendar, CircleCheck, CircleCheckFill, Comment } from '@gravity-ui/icons';
import { Chip, ProgressBar } from '@heroui/react';
import { AvatarWithNameLetters } from '@/components/AvatarWithNameLetters';
import type { BoardCard } from '@/types/features/projects';
import type { OpenCardMenu } from './KanbanCardMenu';
import type { OpenStickerMenu } from '../KanbanSticker/KanbanStickerMenu';
import type { OpenStickerDueDate } from '../KanbanSticker/KanbanStickerMenuDueDate';
import type { OpenStickerLabels } from '../KanbanSticker/KanbanStickerMenuLabels';
import type { OpenStickerPriority } from '../KanbanSticker/KanbanStickerMenuPriority';
import type { OpenStickerUserAssignee } from '../KanbanSticker/KanbanStickerMenuUserAssign';
import { Kanban } from '@/components/Kanban';
import { useRouter } from 'next/navigation';
import { i18n } from '@/localization';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { showRightsDeniedModal } from '@/features/Projects/utils/rightsUtils';
import { projectTaskPath } from '@/features/Projects/utils/projectViewPaths';
import { completeBoardCard, openTaskFromBoard } from '@/redux/taskView/thunks/cards';
import { setTaskViewActiveTab } from '@/redux/taskView/slices';
import { resolveColor } from '../../../utils/columnColor';
import { CARD_BORDER_COLOR_SWATCH } from './CardColorPalette';
import { CardSubtasks } from './CardSubtasks';
import { KanbanCardMenuTrigger } from './KanbanCardMenuTrigger';
import { AddStickerTrigger } from './AddStickerTrigger';
import { memo, useMemo, useRef, useState } from 'react';
import { shallowEqual } from 'react-redux';
import { boardOpenSubtasksCardIdSet } from '@/redux/projects/slices';
import {
  formatDayMonthTimeHumanized,
  formatDateTimeHumanized,
  durationPair,
  cn,
  DUE_DATE_WARNING_MS,
} from '@/lib/utils';

function getDueDateClassName(iso: string, isCompleted:boolean): string {
  const due = new Date(iso);
  if (Number.isNaN(due.getTime()) || isCompleted) return 'text-muted';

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
  canEdit,
  onOpenCardMenu,
  onOpenStickerMenu,
  onOpenStickerUserAssignee,
  onOpenStickerDueDate,
  onOpenStickerPriority,
  onOpenStickerLabels,
  openLabelsCardId = null,
}: {
  task: BoardCard;
  canEdit: boolean;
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
  const router = useRouter();
  // Одна подписка вместо четырёх: на каждый dispatch стора исполняется один
  // селектор на карточку (а не 4×200 на всей доске), сравнение — shallow по 4 полям.
  const { projectId, boardId, isSubtasksOpen, isEditing } = useAppSelector(
    (state) => ({
      projectId: state.projects.view.data?.id,
      boardId: state.projects.view.currentBoardId,
      isSubtasksOpen: state.projects.boardView.openSubtasksCardId === task.id,
      isEditing: state.taskView.card.cardId === task.id,
    }),
    shallowEqual,
  );
  const labelsAnchorRef = useRef<HTMLSpanElement>(null);
  const [isTogglingComplete, setIsTogglingComplete] = useState(false);
  const isCompleted = Boolean(task.completedAt);

  const completeButtonTitle = useMemo(
    () =>
      isCompleted
        ? `Задача выполнена, ${formatDateTimeHumanized(task.completedAt)}`
        : 'Отметить выполненной',
    [isCompleted, task.completedAt],
  );

  const dueDateTitle = useMemo(
    () => (task.dueDate ? `Срок выполнения: ${formatDateTimeHumanized(task.dueDate)}` : undefined),
    [task.dueDate],
  );

  const dueDateLabel = useMemo(
    () => (task.dueDate ? formatDayMonthTimeHumanized(task.dueDate) : null),
    [task.dueDate],
  );

  const timeLabel = durationPair(task.loggedMinutes ?? 0, task.estimateMinutes);
  const timeTitle = timeLabel
    ? `Время записано: ${timeLabel.split(' / ')[0]}, Время запланировано: ${timeLabel.split(' / ')[1]}`
    : undefined;

  const priorityColor =
    task.priority === 'high' ? 'danger' : task.priority === 'medium' ? 'warning' : 'default';
  const priorityBgColor =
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
      target.closest('[data-kanban-card-complete-trigger]') ||
      target.closest('[data-kanban-card-subtasks]') ||
      target.closest('[data-kanban-card-subtasks-trigger]') ||
      target.closest('[data-kanban-card-time-trigger]') ||
      target.closest('[data-slot=kanban-drag-handle]')
    ) {
      return;
    }
    void dispatch(openTaskFromBoard(task.id));

    if (projectId != null && boardId != null) {
      router.push(projectTaskPath(projectId, boardId, task.id), { scroll: false });
    }
  };

  const borderColor = resolveCardBorderColor(task.borderColor);
  const showStickerLabel =
    !task.priority && task.labels.length === 0 && !task.assignees?.length;
  const showLabelsAnchor = task.labels.length > 0 || openLabelsCardId === task.id;

  const openLabelsPopover = () => {
    const anchor = labelsAnchorRef.current;
    if (!anchor) return;
    onOpenStickerLabels({ id: task.id, title: task.title }, anchor);
  };

  const handleToggleComplete = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isTogglingComplete) return;
    if (!canEdit) {
      showRightsDeniedModal(true);
      return;
    }

    setIsTogglingComplete(true);
    try {
      await dispatch(completeBoardCard(task.id));
    } finally {
      setIsTogglingComplete(false);
    }
  };

  return (
    <div
      className="group/card flex cursor-pointer flex-col gap-1 rounded-l-sm border-l-5 border-l-transparent p-2"
      style={borderColor ? { borderLeftColor: borderColor } : undefined}
      onClick={handleOpen}
    >
      <Kanban.DragHandle aria-label="Переместить задачу" />
      <div className="flex min-w-0 items-start gap-2">
        <div className="flex shrink-0 flex-col items-start gap-1 relative">
          <button
            type="button"
            aria-label={isCompleted ? 'Снять отметку выполнения' : 'Отметить выполненной'}
            className={cn(
              'mt-0.5 rounded-md transition-opacity disabled:opacity-50 cursor-pointer',
              isCompleted ? 'text-success' : 'text-muted hover:text-foreground',
            )}
            data-kanban-card-complete-trigger=""
            disabled={isTogglingComplete}
            title={completeButtonTitle}
            onClick={(e) => void handleToggleComplete(e)}
          >
            <div className="absolute z-[1] -top-[7px] -right-[7px] -bottom-[7px] -left-[7px]"></div>
            {isCompleted ? <CircleCheckFill className="size-4.5" /> : <CircleCheck className="size-4.5" />}
          </button>
        </div>
        <span
          className={cn(
            'line-clamp-3 min-w-0 flex-1 overflow-hidden text-sm leading-snug',
            isEditing ? 'underline underline-offset-2' : 'text-foreground',
            isCompleted && 'text-muted line-through',
          )}
        >
          {task.title} <span className="hidden">({task.position})</span>
        </span>
        <KanbanCardMenuTrigger task={task} onOpenCardMenu={onOpenCardMenu} />
      </div>
      {(task.checklistTotal > 0 || task.commentsCount > 0 || task.dueDate) && (
        <div className="flex items-center justify-between gap-2">
          {task.checklistTotal > 0 && (
            <button
              type="button"
              title={`Подзадачи: выполнение ${task.checklistDone} из ${task.checklistTotal}`}
              aria-expanded={isSubtasksOpen}
              aria-label="Показать подзадачи"
              className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-sm transition-opacity hover:opacity-75"
              data-kanban-card-subtasks-trigger=""
              onClick={(e) => {
                e.stopPropagation();
                dispatch(
                  boardOpenSubtasksCardIdSet(isSubtasksOpen ? null : task.id),
                );
              }}
            >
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
            </button>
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
                  getDueDateClassName(task.dueDate, isCompleted),
                )}
                data-kanban-card-due-date-trigger=""
                title={dueDateTitle}
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenStickerDueDate({ id: task.id, title: task.title }, e.currentTarget);
                }}
              >
                <Calendar className="size-3" />
                {dueDateLabel}
              </span>
            )}
          </div>
        </div>
      )}
      {timeLabel ? (
        <button
          type="button"
          className="text-muted w-fit cursor-pointer text-xs"
          data-kanban-card-time-trigger=""
          title={timeTitle}
          onClick={(e) => {
            e.stopPropagation();
            void dispatch(openTaskFromBoard(task.id));
            dispatch(setTaskViewActiveTab('time'));
            if (projectId != null && boardId != null) {
              router.push(`${projectTaskPath(projectId, boardId, task.id)}?tab=time`, { scroll: false });
            }
          }}
        >
          {timeLabel}
        </button>
      ) : null}
      <div className="flex flex-wrap items-center gap-1.5 relative">
        {task.priority ? (
          <span
            className="inline-flex shrink-0"
            data-kanban-card-priority-trigger=""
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
              <span
                className={cn(
                  'inline-flex size-3.5 shrink-0 items-center justify-center rounded-md mr-0.5',
                  task.priority === 'low' ? 'text-foreground' : priorityBgColor,
                )}
                aria-label="Приоритет"
                title={i18n(task.priority)}
              >
                <BarsAscendingAlignLeft
                  className={cn('size-2', task.priority === 'low' ? 'text-current' : 'text-white')}
                />
              </span>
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
        {task.assignees?.length ? (
          <span
            className="inline-flex shrink-0 -space-x-[calc(1.25rem*0.25)]"
            data-kanban-card-assignees={task.id}
          >
            {task.assignees.map((a) => (
              <span
                key={a.id}
                className="cursor-pointer"
                data-assignee-id={a.id}
                data-kanban-card-assignee-trigger=""
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenStickerUserAssignee(
                    {
                      id: task.id,
                      selectedUserIds: task.assignees.map((assignee) => String(assignee.id)),
                    },
                    e.currentTarget,
                  );
                }}
              >
                <AvatarWithNameLetters name={a.name} avatarUrl={a.avatarUrl} />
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
      {isSubtasksOpen && (
        <CardSubtasks
          cardId={task.id}
          onClose={() => dispatch(boardOpenSubtasksCardIdSet(null))}
          onOpenStickerUserAssignee={onOpenStickerUserAssignee}
        />
      )}
      {/*{task.description && (*/}
      {/*  <p className="text-muted line-clamp-2 text-xs">{task.description}</p>*/}
      {/*)}*/}
    </div>
  );
});
