'use client';

import { ArrowLeft, LayoutHeaderColumns, ListCheck, Plus } from '@gravity-ui/icons';
import type { Key, Selection } from '@heroui/react';
import { Button, Label, ListBox, Modal, Spinner } from '@heroui/react';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { toast } from '@/components/Toast';
import { apiFetch } from '@/lib/api';
import { sortBoards } from '@/features/Projects/utils/boardReorder';
import { resolveColor } from '@/features/Projects/utils/columnColor';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { fetchProjectBoardDetail } from '@/redux/projects/thunks/boards';
import type { CitizenAppealDetail } from '@/types/features/citizenAppeals';
import type { BoardColumn, ProjectBoard, ProjectDetail } from '@/types/features/projects';
import type { KanbanProjectNavItem } from '@/types/global';

import { buildCitizenAppealCopyText } from '../utils';

type Step = 'project' | 'board' | 'column';

type CreateTaskDialogProps = {
  appeal: CitizenAppealDetail;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
};

function SelectProject({
  disabled,
  onSelect,
}: {
  disabled?: boolean;
  onSelect: (project: KanbanProjectNavItem) => void;
}) {
  const projects = useAppSelector((state) => state.auth.user?.projects ?? []);
  const sorted = useMemo(
    () => [...projects].sort((a, b) => a.name.localeCompare(b.name, 'ru')),
    [projects],
  );

  if (sorted.length === 0) {
    return <p className="text-muted text-sm">Нет доступных проектов.</p>;
  }

  return (
    <ListBox
      aria-label="Выберите проект"
      className="max-h-72 w-full overflow-y-auto"
      selectionMode="none"
      onAction={(key) => {
        if (disabled) return;
        const project = sorted.find((item) => String(item.id) === String(key));
        if (project) onSelect(project);
      }}
    >
      {sorted.map((project) => (
        <ListBox.Item key={project.id} id={project.id} textValue={project.name}>
          <ListCheck className="text-muted size-4 shrink-0" />
          <Label>{project.name}</Label>
        </ListBox.Item>
      ))}
    </ListBox>
  );
}

function SelectBoard({
  boards,
  onSelect,
}: {
  boards: ProjectBoard[];
  onSelect: (board: ProjectBoard) => void;
}) {
  if (boards.length === 0) {
    return <p className="text-muted text-sm">В проекте нет досок.</p>;
  }

  return (
    <ListBox
      aria-label="Выберите доску"
      className="max-h-72 w-full overflow-y-auto"
      selectionMode="none"
      onAction={(key) => {
        const board = boards.find((item) => String(item.id) === String(key));
        if (board) onSelect(board);
      }}
    >
      {boards.map((board) => (
        <ListBox.Item key={board.id} id={board.id} textValue={board.title}>
          <LayoutHeaderColumns className="text-muted size-4 shrink-0" />
          <Label>{board.title}</Label>
        </ListBox.Item>
      ))}
    </ListBox>
  );
}

function SelectColumn({
  projectId,
  boardId,
  boardTitle,
  selectedColumnId,
  disabled,
  onSelect,
  onError,
}: {
  projectId: number;
  boardId: number;
  boardTitle: string;
  selectedColumnId: number | null;
  disabled?: boolean;
  onSelect: (columnId: number) => void;
  onError: () => void;
}) {
  const dispatch = useAppDispatch();
  const [columns, setColumns] = useState<BoardColumn[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    setLoading(true);
    setColumns([]);

    void dispatch(fetchProjectBoardDetail(projectId, boardId))
      .then((detail) => {
        if (!cancelled) setColumns(detail.columns);
      })
      .catch(() => {
        if (cancelled) return;
        toast.error('Не удалось загрузить колонки доски');
        onError();
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [boardId, dispatch, onError, projectId]);

  const handleSelectionChange = (keys: Selection) => {
    if (disabled) return;
    const key = keys === 'all' ? null : ([...keys][0] as Key | undefined);
    if (key == null) return;
    onSelect(Number(key));
  };

  return (
    <>
      <p className="text-muted ps-3 text-sm">
        Доска: <span className="text-foreground">{boardTitle}</span>
      </p>
      {loading ? (
        <div className="flex justify-center py-6">
          <Spinner size="sm" color="accent" />
        </div>
      ) : columns.length === 0 ? (
        <p className="text-muted ps-3 text-sm">На доске нет колонок.</p>
      ) : (
        <ListBox
          aria-label="Выберите колонку"
          className="max-h-72 w-full overflow-y-auto"
          selectionMode="single"
          selectedKeys={selectedColumnId == null ? new Set() : new Set([selectedColumnId])}
          onSelectionChange={handleSelectionChange}
          disabledKeys={disabled ? columns.map((column) => column.id) : undefined}
        >
          {columns.map((column) => {
            const color = resolveColor(column.headerColor);
            return (
              <ListBox.Item key={column.id} id={column.id} textValue={column.title}>
                <span
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: color }}
                />
                <Label>{column.title}</Label>
                <ListBox.ItemIndicator />
              </ListBox.Item>
            );
          })}
        </ListBox>
      )}
    </>
  );
}

export function CreateTaskDialog({ appeal, isOpen, onOpenChange }: CreateTaskDialogProps) {
  const accessToken = useAppSelector((state) => state.auth.accessToken);

  const [step, setStep] = useState<Step>('project');
  const [selectedProject, setSelectedProject] = useState<KanbanProjectNavItem | null>(null);
  const [boards, setBoards] = useState<ProjectBoard[]>([]);
  const [selectedBoard, setSelectedBoard] = useState<ProjectBoard | null>(null);
  const [selectedColumnId, setSelectedColumnId] = useState<number | null>(null);
  const [loadingBoards, setLoadingBoards] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setStep('project');
    setSelectedProject(null);
    setBoards([]);
    setSelectedBoard(null);
    setSelectedColumnId(null);
    setLoadingBoards(false);
    setIsSubmitting(false);
  }, [isOpen]);

  const handleSelectProject = useCallback(
    async (project: KanbanProjectNavItem) => {
      if (loadingBoards) return;
      setSelectedProject(project);
      setSelectedBoard(null);
      setSelectedColumnId(null);
      setLoadingBoards(true);
      try {
        const data = await apiFetch<ProjectDetail>(`/spa/api/kanban/projects/${project.id}`, {
          method: 'GET',
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
          isCustomErrorHandler: true,
        });
        setBoards(sortBoards(data.boards));
        setStep('board');
      } catch {
        toast.error('Не удалось загрузить доски проекта');
        setSelectedProject(null);
      } finally {
        setLoadingBoards(false);
      }
    },
    [accessToken, loadingBoards],
  );

  const handleSelectBoard = (board: ProjectBoard) => {
    setSelectedBoard(board);
    setSelectedColumnId(null);
    setStep('column');
  };

  const handleBackToProjects = useCallback(() => {
    setStep('project');
    setSelectedProject(null);
    setBoards([]);
    setSelectedBoard(null);
    setSelectedColumnId(null);
  }, []);

  const handleBackToBoards = useCallback(() => {
    setStep('board');
    setSelectedBoard(null);
    setSelectedColumnId(null);
  }, []);

  const handleSubmit = async () => {
    if (
      selectedProject == null
      || selectedBoard == null
      || selectedColumnId == null
      || isSubmitting
    ) {
      return;
    }

    setIsSubmitting(true);
    try {
      const title = `Обращение ${appeal.publicId} · ${appeal.fio}`.slice(0, 500);
      const description = buildCitizenAppealCopyText(appeal);
      const created = await apiFetch<{ id: number }>('/spa/api/kanban/cards', {
        method: 'POST',
        credentials: 'include',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          column_id: selectedColumnId,
          title,
        }),
        isCustomErrorHandler: true,
      });
      await apiFetch(`/spa/api/kanban/cards/${created.id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ description }),
        isCustomErrorHandler: true,
      });
      toast.success(
        `Задача создана в проекте «${selectedProject.name}» на доске «${selectedBoard.title}»`,
      );
      onOpenChange(false);
    } catch {
      toast.error('Не удалось создать задачу');
    } finally {
      setIsSubmitting(false);
    }
  };

  const heading =
    step === 'project'
      ? 'Выберите проект'
      : step === 'board'
        ? 'Выберите доску'
        : 'Выберите колонку';

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container placement="center">
        <Modal.Dialog className="max-w-md">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading className="ps-3">{heading}</Modal.Heading>
          </Modal.Header>
          <Modal.Body className="flex flex-col gap-3">
            {step === 'project' ? (
              loadingBoards ? (
                <div className="flex justify-center py-6">
                  <Spinner size="sm" color="accent" />
                </div>
              ) : (
                <SelectProject disabled={loadingBoards} onSelect={(project) => void handleSelectProject(project)} />
              )
            ) : null}
            {step === 'board' && selectedProject ? (
              <>
                <p className="text-muted ps-3 text-sm">
                  Проект: <span className="text-foreground">{selectedProject.name}</span>
                </p>
                <SelectBoard boards={boards} onSelect={handleSelectBoard} />
              </>
            ) : null}
            {step === 'column' && selectedProject && selectedBoard ? (
              <SelectColumn
                projectId={selectedProject.id}
                boardId={selectedBoard.id}
                boardTitle={selectedBoard.title}
                selectedColumnId={selectedColumnId}
                disabled={isSubmitting}
                onSelect={setSelectedColumnId}
                onError={handleBackToBoards}
              />
            ) : null}
          </Modal.Body>
          <Modal.Footer className="flex justify-between gap-2">
            {step !== 'project' ? (
              <Button
                type="button"
                variant="secondary"
                isDisabled={isSubmitting}
                onPress={step === 'column' ? handleBackToBoards : handleBackToProjects}
              >
                <ArrowLeft className="size-4" />
                Назад
              </Button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <Button
                type="button"
                variant="secondary"
                isDisabled={isSubmitting}
                onPress={() => onOpenChange(false)}
              >
                Отмена
              </Button>
              {step === 'column' ? (
                <Button
                  type="button"
                  variant="primary"
                  isDisabled={selectedColumnId == null || isSubmitting}
                  onPress={() => void handleSubmit()}
                >
                  {isSubmitting ? <Spinner size="sm" color="current" /> : <Plus className="size-4" />}
                  Создать
                </Button>
              ) : null}
            </div>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
