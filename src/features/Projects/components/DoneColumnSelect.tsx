'use client';

import { Label, ListBox, Select, Spinner } from '@heroui/react';
import { useState, type Key } from 'react';

import { useAppDispatch } from '@/redux/hooks';
import { fetchProjectBoardDetail, patchProjectBoardDoneColumn } from '@/redux/projects/thunks/boards';
import type { ProjectBoard } from '@/types/features/projects';

const DONE_COLUMN_NONE = 'none';

export function DoneColumnSelect({
  projectId,
  board,
}: {
  projectId: number;
  board: ProjectBoard;
}) {
  const dispatch = useAppDispatch();
  const [isSaving, setIsSaving] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoadingColumns, setIsLoadingColumns] = useState(false);
  const [columns, setColumns] = useState<{ id: number; title: string }[]>([]);
  const selected = board.doneColumnId != null ? String(board.doneColumnId) : DONE_COLUMN_NONE;
  const showColumnsSpinner = isLoadingColumns && columns.length === 0;

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open);
    if (!open || columns.length > 0 || isLoadingColumns) return;
    setIsLoadingColumns(true);
    void dispatch(fetchProjectBoardDetail(projectId, board.id))
      .then((detail) => {
        setColumns(detail.columns.map((column) => ({ id: column.id, title: column.title })));
      })
      .catch(() => {
        // apiFetch уже показал тост; без catch это уходило в unhandledrejection
      })
      .finally(() => {
        setIsLoadingColumns(false);
      });
  };

  const handleChange = async (key: Key | null) => {
    if (key == null || isSaving || showColumnsSpinner) return;
    const next = key === DONE_COLUMN_NONE ? null : Number(key);
    if (next === board.doneColumnId || (next == null && board.doneColumnId == null)) return;
    if (next != null && Number.isNaN(next)) return;

    setIsSaving(true);
    try {
      await dispatch(patchProjectBoardDoneColumn(projectId, board.id, next));
    } catch {
      /* apiFetch already toasts */
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="relative z-[1] min-w-[180px] max-w-[240px]"
      onClick={(event) => event.stopPropagation()}
      onPointerDown={(event) => event.stopPropagation()}
    >
      <Select
        className="w-full"
        value={selected}
        isOpen={isOpen}
        onChange={(next: Key | null) => void handleChange(next)}
        onOpenChange={handleOpenChange}
        aria-label="Колонка для выполненных задач"
        isDisabled={isSaving}
      >
        <Label className="sr-only">Колонка для выполненных задач</Label>
        <Select.Trigger>
          <Select.Value />
          <Select.Indicator />
        </Select.Trigger>
        <Select.Popover>
          <ListBox>
            <ListBox.Item id={DONE_COLUMN_NONE} textValue="Не выбрана">
              Не выбрана
              <ListBox.ItemIndicator />
            </ListBox.Item>
            {columns.length === 0 && board.doneColumnId != null ? (
              <ListBox.Item id={String(board.doneColumnId)} textValue="Выбрана">
                Выбрана
              </ListBox.Item>
            ) : null}
            {showColumnsSpinner ? (
              <ListBox.Item id="loading" textValue="Загрузка" isDisabled>
                <Spinner size="sm" color="current" />
                Загрузка…
              </ListBox.Item>
            ) : null}
            {columns.map((column) => (
              <ListBox.Item key={column.id} id={String(column.id)} textValue={column.title}>
                {column.title}
                <ListBox.ItemIndicator />
              </ListBox.Item>
            ))}
          </ListBox>
        </Select.Popover>
      </Select>
    </div>
  );
}
