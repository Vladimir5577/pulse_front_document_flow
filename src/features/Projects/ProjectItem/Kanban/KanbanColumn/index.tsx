'use client';

import { Check, Ellipsis, Pencil, Plus, TrashBin } from '@gravity-ui/icons';
import { Button, Dropdown, Label, Spinner, Tooltip } from '@heroui/react';
import type { UseKanbanColumnReturn, UseKanbanReturn } from '@heroui-pro/react';
import { Kanban, useKanbanCardPlaceholder } from '@heroui-pro/react';
import { useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { deleteBoardColumn, patchBoardColumn } from '@/redux/projects/projectsThunkColumns';
import { useProjectKanbanColumn } from '../hooks/useProjectKanbanColumn';
import type { BoardColumn, KanbanItem } from '@/types/features/projects';
import { KanbanCard } from '../KanbanCard';
import { KANBAN_COLOR_OPTIONS, columnColorMix, resolveColor } from '../utils/columnColor';
import { AddCardForm } from './AddCardForm';
import { ColumnMoveButtons } from './ColumnMoveButtons';

export type { KanbanItem };

function EmptyColumnState({ isDropTarget }: { isDropTarget: boolean }) {
  if (isDropTarget) {
    return (
      <div
        className="border-accent kanban__drop-indicator box-border min-h-[var(--kanban-drop-height,2.5rem)] w-full min-w-0 shrink-0"
        data-drop-target
      />
    );
  }

  return <span className="text-muted w-full py-6 text-center text-sm">Нет задач</span>;
}

export function KanbanColumn({
  column,
  kanban,
  canMoveLeft,
  canMoveRight,
  onMoveLeft,
  onMoveRight,
}: {
  column: BoardColumn;
  kanban: UseKanbanReturn<KanbanItem>;
  canMoveLeft: boolean;
  canMoveRight: boolean;
  onMoveLeft: () => void;
  onMoveRight: () => void;
}) {
  const dispatch = useAppDispatch();
  const projectId = useAppSelector((state) => state.projects.view.data?.id ?? null);
  const boardId = useAppSelector((state) => state.projects.boardView.data?.id ?? null);
  const [isAdding, setIsAdding] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isUpdatingColor, setIsUpdatingColor] = useState(false);
  const [isRenaming, setIsRenaming] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [pendingHeaderColor, setPendingHeaderColor] = useState<string | null>(null);
  const { renderDropIndicator } = useKanbanCardPlaceholder({
    renderIndicator: (target) => <Kanban.DropIndicator className="border-accent" target={target} />,
  });
  const { dragAndDropHooks, items } = useProjectKanbanColumn(kanban, String(column.id), {
    renderDropIndicator,
  });

  const color = resolveColor(column.headerColor);
  const bgAlpha8 = columnColorMix(color, 18);
  const bgAlpha15 = columnColorMix(color, 35);
  const isColumnPending = isUpdatingColor || isRenaming || isDeleting;
  const spinnerColor = resolveColor(pendingHeaderColor ?? column.headerColor);

  const handleColorChange = (nextColor: string) => {
    if (projectId == null || boardId == null || isUpdatingColor) return;
    if (column.headerColor === nextColor) return;

    setPendingHeaderColor(nextColor);
    setIsUpdatingColor(true);
    void dispatch(
      patchBoardColumn(column.id, {
        projectId,
        boardId,
        headerColor: nextColor,
      }),
    ).finally(() => {
      setIsUpdatingColor(false);
      setPendingHeaderColor(null);
      setIsMenuOpen(false);
    });
  };

  const handleRenameColumn = () => {
    if (projectId == null || boardId == null || isRenaming) return;

    const title = window.prompt('Новое название колонки', column.title);
    if (title == null) return;

    const trimmed = title.trim();
    if (!trimmed || trimmed === column.title) return;

    setIsRenaming(true);
    void dispatch(
      patchBoardColumn(column.id, {
        projectId,
        boardId,
        title: trimmed,
      }),
    ).finally(() => {
      setIsRenaming(false);
      setIsMenuOpen(false);
    });
  };

  const handleDeleteColumn = () => {
    if (projectId == null || boardId == null || isDeleting) return;
    if (!window.confirm(`Удалить колонку «${column.title}»?`)) return;

    setIsDeleting(true);
    void dispatch(deleteBoardColumn(projectId, boardId, column.id)).finally(() => {
      setIsDeleting(false);
      setIsMenuOpen(false);
    });
  };

  return (
    <div className="group relative h-full min-h-0 min-w-0 pt-5">
      <ColumnMoveButtons
        canMoveLeft={canMoveLeft}
        canMoveRight={canMoveRight}
        onMoveLeft={onMoveLeft}
        onMoveRight={onMoveRight}
      />
      <Kanban.Column className="h-full min-h-0 gap-0 pt-0">
        <Kanban.ColumnHeader
          className="shrink-0 rounded-t-[calc(var(--radius-2xl)_+_var(--radius-sm))] px-3 py-2.5"
          style={{ backgroundColor: bgAlpha8 }}
        >
          <span
            className="flex items-center gap-2 rounded-[calc(var(--radius)*infinity)] px-3 py-1"
            style={{ backgroundColor: bgAlpha15 }}
          >
            {isColumnPending ? (
              <span
                aria-label="Сохранение"
                className="flex size-2.5 shrink-0 items-center justify-center"
                style={{ color: spinnerColor }}
              >
                <Spinner color="current" size="sm" />
              </span>
            ) : (
              <Kanban.ColumnIndicator style={{ backgroundColor: color }} />
            )}
            <Kanban.ColumnTitle className="max-w-[130px] overflow-hidden text-ellipsis text-nowrap">{column.title}</Kanban.ColumnTitle>
          </span>
          <Kanban.ColumnCount style={{ color }}>{items.length}</Kanban.ColumnCount>
          <Kanban.ColumnActions>
            <Tooltip delay={300}>
              <Button
                isIconOnly
                aria-label="Add task"
                size="sm"
                variant="primary"
                className="w-[25px] h-[25px]"
                onPress={() => setIsAdding((v) => !v)}
              >
                <Plus />
              </Button>
              <Tooltip.Content>Add task</Tooltip.Content>
            </Tooltip>
            <Dropdown isOpen={isMenuOpen} onOpenChange={setIsMenuOpen}>
              <Tooltip delay={300}>
                <Button
                  isIconOnly
                  aria-label="More options"
                  size="sm"
                  variant="primary"
                  className="w-[25px] h-[25px] ml-1"
                  isDisabled={isColumnPending}
                >
                  <Ellipsis />
                </Button>
                <Tooltip.Content>More options</Tooltip.Content>
              </Tooltip>
              <Dropdown.Popover>
                <Dropdown.Menu aria-label="Column options">
                  <Dropdown.Item id="rename" textValue="Переименовать" onPress={handleRenameColumn}>
                    <Pencil className="size-4" />
                    <Label>Переименовать</Label>
                  </Dropdown.Item>
                  <Dropdown.Section>
                    <Dropdown.Item id="palette-row" textValue="Палитра цветов">
                      <div
                        className="flex items-center gap-2 overflow-x-auto py-1"
                        onPointerDown={(event) => event.stopPropagation()}
                      >
                        {KANBAN_COLOR_OPTIONS.map((option) => {
                          const optionColor = resolveColor(option.id);
                          const isActive = option.id === column.headerColor;
                          return (
                            <button
                              key={option.id}
                              type="button"
                              aria-label={option.label}
                              title={option.label}
                              className={`flex size-6 shrink-0 items-center justify-center rounded-full transition-colors ${
                                isActive ? 'ring-accent ring-2 ring-offset-1' : ''
                              } ${isUpdatingColor ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}
                              style={{ backgroundColor: optionColor }}
                              disabled={isUpdatingColor}
                              onClick={(event) => {
                                event.preventDefault();
                                event.stopPropagation();
                                handleColorChange(option.id);
                              }}
                            >
                              {isActive ? <Check className="text-background size-3" /> : null}
                            </button>
                          );
                        })}
                      </div>
                    </Dropdown.Item>
                  </Dropdown.Section>
                  <Dropdown.Item id="delete" textValue="Удалить" onPress={handleDeleteColumn}>
                    <TrashBin className="size-4 text-danger" />
                    <Label className="text-danger">Удалить</Label>
                  </Dropdown.Item>
                </Dropdown.Menu>
              </Dropdown.Popover>
            </Dropdown>
          </Kanban.ColumnActions>
        </Kanban.ColumnHeader>
        <Kanban.ColumnBody
          className="!min-h-0 rounded-t-none"
          style={{ backgroundColor: bgAlpha8 }}
        >
          <div className="min-h-0 flex-1 overflow-y-auto">
            {isAdding && (
              <div className="px-2">
                <AddCardForm columnId={column.id} onClose={() => setIsAdding(false)} />
              </div>
            )}
            <Kanban.CardList
              aria-label={column.title}
              className="pb-2 pt-0 [&_[data-slot=kanban-card][data-focus-visible=true]_[data-slot=kanban-drag-handle]]:!sr-only [&_[data-slot=kanban-card][data-focus-visible=true]_[data-slot=kanban-drag-handle]]:!size-0 [&_[data-slot=kanban-card][data-focus-visible=true]_[data-slot=kanban-drag-handle]]:!overflow-hidden [&_[data-slot=kanban-card][data-focus-visible=true]_[data-slot=kanban-drag-handle]]:!p-0 [&_[data-slot=kanban-card][data-focus-visible=true]_[data-slot=kanban-drag-handle]]:!opacity-0 [&[data-empty]]:items-stretch [&[data-empty]]:justify-start [&_[data-slot=kanban-empty]]:w-full [&_[data-slot=kanban-empty]]:p-0"
              dragAndDropHooks={
                dragAndDropHooks as UseKanbanColumnReturn<KanbanItem>['dragAndDropHooks']
              }
              items={items}
              renderEmptyState={({ isDropTarget }) => (
                <EmptyColumnState isDropTarget={isDropTarget} />
              )}
            >

              {(task) => (
                <Kanban.Card className="[&_[data-slot=kanban-card-content]]:!p-0" id={String(task.id)} textValue={task.title}>
                  <KanbanCard task={task} />
                </Kanban.Card>
              )}
            </Kanban.CardList>
          </div>
        </Kanban.ColumnBody>
      </Kanban.Column>
    </div>
  );
}
