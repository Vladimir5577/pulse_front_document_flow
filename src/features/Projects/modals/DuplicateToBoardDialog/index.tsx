'use client';

import { ArrowLeft, ListCheck } from '@gravity-ui/icons';
import { Button, Label, ListBox, Modal, Spinner } from '@heroui/react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from '@/components/Toast';
import { apiFetch } from '@/lib/api';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { boardPendingTaskMenuIdSet } from '@/redux/projects/slices';
import { duplicateBoardCard, transferBoardCard } from '@/redux/taskView/thunks/cards';
import type { ProjectBoard, ProjectDetail } from '@/types/features/projects';
import type { KanbanProjectNavItem } from '@/types/global';
import { SelectBoard } from './SelectBoard';
import { SelectColumn } from './SelectColumn';

type Step = 'project' | 'board' | 'column';

export type CardToBoardMode = 'duplicate' | 'move' | 'moveProject';

interface DuplicateToBoardDialogProps {
  cardId: number;
  mode: CardToBoardMode;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

export function DuplicateToBoardDialog({
  cardId,
  mode,
  isOpen,
  onOpenChange,
}: DuplicateToBoardDialogProps) {
  const dispatch = useAppDispatch();
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const currentProjectId = useAppSelector((state) => state.projects.view.data?.id);
  const myProjects = useAppSelector((state) => state.auth.user?.projects);
  const otherProjects = useMemo(
    () =>
      [...(myProjects ?? [])]
        .filter((project) => project.id !== currentProjectId)
        .sort((a, b) => a.name.localeCompare(b.name, 'ru')),
    [myProjects, currentProjectId],
  );

  const [step, setStep] = useState<Step>(mode === 'moveProject' ? 'project' : 'board');
  const [selectedProject, setSelectedProject] = useState<KanbanProjectNavItem | null>(null);
  const [projectBoards, setProjectBoards] = useState<ProjectBoard[]>([]);
  const [boardsLoading, setBoardsLoading] = useState(false);
  const [selectedBoard, setSelectedBoard] = useState<ProjectBoard | null>(null);
  const [selectedColumnId, setSelectedColumnId] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setStep(mode === 'moveProject' ? 'project' : 'board');
    setSelectedProject(null);
    setProjectBoards([]);
    setBoardsLoading(false);
    setSelectedBoard(null);
    setSelectedColumnId(null);
    setIsSubmitting(false);
  }, [isOpen, mode]);

  const handleSelectProject = (project: KanbanProjectNavItem) => {
    setSelectedProject(project);
    setProjectBoards([]);
    setBoardsLoading(true);
    setSelectedBoard(null);
    setSelectedColumnId(null);
    setStep('board');
  };

  useEffect(() => {
    if (!isOpen || mode !== 'moveProject' || selectedProject == null) return;

    let cancelled = false;
    setBoardsLoading(true);
    void apiFetch<ProjectDetail>(`/spa/api/kanban/projects/${selectedProject.id}`, {
      credentials: 'include',
      headers: { Authorization: `Bearer ${accessToken}` },
    })
      .then((detail) => {
        if (!cancelled) setProjectBoards(detail.boards.filter((board) => !board.archivedAt));
      })
      .catch(() => {
        if (cancelled) return;
        toast.error('Не удалось загрузить доски проекта');
        setStep('project');
        setSelectedProject(null);
      })
      .finally(() => {
        if (!cancelled) setBoardsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [accessToken, isOpen, mode, selectedProject]);

  const handleSelectBoard = (board: ProjectBoard) => {
    setSelectedBoard(board);
    setSelectedColumnId(null);
    setStep('column');
  };

  const handleBack = useCallback(() => {
    if (step === 'column') {
      setStep('board');
      setSelectedColumnId(null);
      return;
    }
    setStep('project');
    setSelectedBoard(null);
    setSelectedProject(null);
    setProjectBoards([]);
  }, [step]);

  const handleSubmit = async () => {
    if (selectedBoard == null || selectedColumnId == null || isSubmitting) return;

    setIsSubmitting(true);
    dispatch(boardPendingTaskMenuIdSet(cardId));
    try {
      if (mode === 'move' || mode === 'moveProject') {
        await dispatch(transferBoardCard(cardId, selectedColumnId));
        toast.success(
          mode === 'moveProject' && selectedProject
            ? `Задача перенесена в проект ${selectedProject.name}`
            : `Задача перенесена на доску ${selectedBoard.title}`,
        );
      } else {
        await dispatch(
          duplicateBoardCard(cardId, { boardId: selectedBoard.id, columnId: selectedColumnId }),
        );
        toast.success(`Задача продублирована на доску ${selectedBoard.title}`);
      }
      onOpenChange(false);
    } catch {
      toast.error(
        mode === 'duplicate' ? 'Не удалось продублировать задачу' : 'Не удалось перенести задачу',
      );
    } finally {
      setIsSubmitting(false);
      dispatch(boardPendingTaskMenuIdSet(null));
    }
  };

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container placement="center">
        <Modal.Dialog className="max-w-md">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading className="ps-3">
              {step === 'project'
                ? 'Выберите проект'
                : step === 'board'
                  ? 'Выберите доску'
                  : 'Выберите колонку'}
            </Modal.Heading>
          </Modal.Header>
          <Modal.Body className="flex flex-col gap-3">
            {step === 'project' ? (
              otherProjects.length === 0 ? (
                <p className="text-muted text-sm">Нет других проектов.</p>
              ) : (
                <ListBox
                  aria-label="Выберите проект"
                  className="max-h-72 w-full overflow-y-auto"
                  selectionMode="none"
                  onAction={(key) => {
                    const project = otherProjects.find((item) => String(item.id) === String(key));
                    if (project) handleSelectProject(project);
                  }}
                >
                  {otherProjects.map((project) => (
                    <ListBox.Item key={project.id} id={project.id} textValue={project.name}>
                      <ListCheck className="text-muted size-4 shrink-0" />
                      <Label>{project.name}</Label>
                    </ListBox.Item>
                  ))}
                </ListBox>
              )
            ) : step === 'board' ? (
              boardsLoading ? (
                <div className="flex justify-center py-6">
                  <Spinner size="sm" color="accent" />
                </div>
              ) : (
                <SelectBoard
                  boards={mode === 'moveProject' ? projectBoards : undefined}
                  emptyText={mode === 'moveProject' ? 'В проекте нет досок.' : undefined}
                  onSelect={handleSelectBoard}
                />
              )
            ) : selectedBoard ? (
              <SelectColumn
                boardId={selectedBoard.id}
                projectId={mode === 'moveProject' ? selectedProject?.id : undefined}
                boardTitle={selectedBoard.title}
                selectedColumnId={selectedColumnId}
                disabled={isSubmitting}
                onSelect={setSelectedColumnId}
                onError={handleBack}
              />
            ) : null}
          </Modal.Body>
          <Modal.Footer className="flex justify-between gap-2">
            {step !== 'project' && (step === 'column' || mode === 'moveProject') ? (
              <Button
                type="button"
                variant="secondary"
                isDisabled={isSubmitting}
                onPress={handleBack}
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
                  {isSubmitting ? <Spinner size="sm" color="current" /> : null}
                  {mode === 'duplicate' ? 'Дублировать' : 'Перенести'}
                </Button>
              ) : null}
            </div>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
