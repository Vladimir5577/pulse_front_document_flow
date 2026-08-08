'use client';

import { Minus, Plus } from '@gravity-ui/icons';
import { Button, Input, Label, Modal, Spinner, TextField } from '@heroui/react';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { ButtonIcon } from '@/components/ButtonIcon';
import { i18n } from '@/localization';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { createProjectBoard } from '@/redux/projects/projectsThunkBoards';
import { getFirstBoardId } from '@/features/Projects/utils/boardReorder';
import { projectBoardPath } from '@/features/Projects/utils/projectViewPaths';
import { ColumnColorPickerPopover } from '../ProjectView/Kanban/KanbanColumn/ColumnColorPickerPopover';
import type { KanbanColorKey } from '../utils/columnColor';

const DEFAULT_BOARD_COLUMNS = [
  'К выполнению',
  'В работе',
  'Сделаны',
  'Проверены',
] as const;

const DEFAULT_COLUMN_COLORS: KanbanColorKey[] = [
  'bg-success',
  'bg-primary',
  'bg-warning',
  'bg-danger',
];

interface ColumnRow {
  id: string;
  value: string;
  headerColor: KanbanColorKey;
}

function defaultColorForIndex(index: number): KanbanColorKey {
  return DEFAULT_COLUMN_COLORS[index % DEFAULT_COLUMN_COLORS.length];
}

function createInitialColumnRows(): ColumnRow[] {
  return DEFAULT_BOARD_COLUMNS.map((value, index) => ({
    id: String(index),
    value,
    headerColor: defaultColorForIndex(index),
  }));
}

interface CreateBoardDialogProps {
  projectId: number;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CreateBoardDialog({ projectId, isOpen, onOpenChange }: CreateBoardDialogProps) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const pathname = usePathname();
  const boards = useAppSelector((state) => state.projects.view.data?.boards ?? []);
  const formId = useId();
  const [title, setTitle] = useState('');
  const [columnRows, setColumnRows] = useState<ColumnRow[]>(createInitialColumnRows);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);

  const resetForm = useCallback(() => {
    setTitle('');
    setColumnRows(createInitialColumnRows());
    setError(null);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    resetForm();
    const timer = window.setTimeout(() => {
      titleInputRef.current?.focus();
    }, 50);
    return () => window.clearTimeout(timer);
  }, [isOpen, resetForm]);

  const columnsPayload = columnRows
    .map((row) => ({
      title: row.value.trim(),
      headerColor: row.headerColor,
    }))
    .filter((col) => col.title !== '');

  const canSubmit = title.trim() !== '' && columnsPayload.length > 0 && !isSubmitting;

  const handleAddColumnRow = () => {
    setColumnRows((rows) => [
      ...rows,
      {
        id: String(rows.length),
        value: '',
        headerColor: defaultColorForIndex(rows.length),
      },
    ]);
  };

  const handleRemoveColumnRow = (id: string) => {
    setColumnRows((rows) => {
      if (rows.length <= 1) return rows;
      return rows
        .filter((row) => row.id !== id)
        .map((row, index) => ({ ...row, id: String(index) }));
    });
  };

  const handleSubmit = async () => {
    if (!canSubmit) return;

    setIsSubmitting(true);
    setError(null);

    try {
      const board = await dispatch(
        createProjectBoard(projectId, title.trim(), columnsPayload),
      );
      // С kanban — на новую доску; с /edit остаёмся (список обновит redux).
      if (board?.id != null && !pathname.includes('/edit')) {
        const nextBoards = [...boards.filter((b) => b.id !== board.id), board];
        router.push(projectBoardPath(projectId, board.id, getFirstBoardId(nextBoards)), {
          scroll: false,
        });
      }
      onOpenChange(false);
    } catch (e: unknown) {
      const code = e instanceof Error ? e.message : '';
      setError(code ? i18n(code) : 'Не удалось создать доску');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container>
        <Modal.Dialog className="max-w-md">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>Новая доска</Modal.Heading>
          </Modal.Header>
          <Modal.Body>
            <form
              id={formId}
              className="flex flex-col gap-4 p-1"
              onSubmit={(event) => {
                event.preventDefault();
                void handleSubmit();
              }}
            >
              <TextField isRequired className="w-full" name="board-title">
                <Label className="sr-only">Название доски</Label>
                <Input
                  ref={titleInputRef}
                  fullWidth
                  placeholder="Название доски"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (error) setError(null);
                  }}
                  disabled={isSubmitting}
                />
              </TextField>

              <div className="flex flex-col gap-2">
                <Label>Столбцы</Label>
                <div className="flex flex-col gap-2">
                  {columnRows.map((row) => (
                    <div key={row.id} className="flex items-center gap-2">
                      <ColumnColorPickerPopover
                        colorId={row.headerColor}
                        disabled={isSubmitting}
                        onSelect={(headerColor) => {
                          setColumnRows((rows) =>
                            rows.map((item) =>
                              item.id === row.id
                                ? { ...item, headerColor: headerColor as KanbanColorKey }
                                : item,
                            ),
                          );
                        }}
                      />
                      <Input
                        fullWidth
                        maxLength={200}
                        aria-label="Название столбца"
                        placeholder="Название столбца"
                        value={row.value}
                        disabled={isSubmitting}
                        onChange={(e) => {
                          const next = e.target.value;
                          setColumnRows((rows) =>
                            rows.map((item) =>
                              item.id === row.id ? { ...item, value: next } : item,
                            ),
                          );
                        }}
                      />
                      <ButtonIcon
                        label="Удалить столбец"
                        size="sm"
                        variant="secondary"
                        className="size-8 min-w-8 shrink-0 rounded-full"
                        isDisabled={isSubmitting || columnRows.length <= 1}
                        onPress={() => handleRemoveColumnRow(row.id)}
                      >
                        <Minus className="size-4" />
                      </ButtonIcon>
                    </div>
                  ))}
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="w-fit"
                  isDisabled={isSubmitting}
                  onPress={handleAddColumnRow}
                >
                  <Plus className="size-4" />
                  Добавить столбец
                </Button>
              </div>

              {error ? <p className="text-danger text-sm">{error}</p> : null}
            </form>
          </Modal.Body>
          <div className="flex justify-end gap-2 py-4">
            <Button
              type="submit"
              form={formId}
              variant="primary"
              isDisabled={!canSubmit}
              onPress={() => void handleSubmit()}
            >
              {isSubmitting ? (
                <>
                  <Spinner color="current" size="sm" />
                  Создание…
                </>
              ) : (
                <>
                  <Plus className="size-4" />
                  Создать доску
                </>
              )}
            </Button>
          </div>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
