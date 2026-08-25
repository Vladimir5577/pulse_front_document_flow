'use client';

import { ArrowLeft, Plus } from '@gravity-ui/icons';
import { Button, Modal, Spinner } from '@heroui/react';
import { useCallback, useEffect, useState } from 'react';

import { toast } from '@/components/Toast';
import { apiFetch } from '@/lib/api';
import { fetchAuthedBlob } from '@/lib/download';
import { sortBoards } from '@/features/Projects/utils/boardReorder';
import { useAppSelector } from '@/redux/hooks';
import type { CitizenAppealDetail, CitizenAppealFile } from '@/types/features/citizenAppeals';
import type { BoardColumn, ProjectBoard, ProjectDetail, ProjectMember } from '@/types/features/projects';
import type { KanbanProjectNavItem } from '@/types/global';

import { buildCitizenAppealCopyText } from '../../utils';
import { SelectBoard } from './SelectBoard';
import { SelectColumn } from './SelectColumn';
import { SelectProject } from './SelectProject';
import { TaskDetails } from './TaskDetails';

type Step = 'project' | 'board' | 'column' | 'details';

function defaultTitle(appeal: CitizenAppealDetail): string {
  return `Обращение ${appeal.publicId} · ${appeal.fio}`.slice(0, 500);
}

function dateFromLocal(value: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

async function downloadAppealFiles(files: CitizenAppealFile[]): Promise<File[]> {
  return Promise.all(
    files.map(async (file) => {
      const blob = await fetchAuthedBlob(`${file.url}?download=1`);
      return new File([blob], file.originalName, { type: file.mimeType || blob.type });
    }),
  );
}

async function uploadCardAttachments(
  cardId: number,
  files: File[],
  accessToken: string | null,
): Promise<void> {
  for (const file of files) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('context', 'description');
    await apiFetch(`/spa/api/kanban/cards/${cardId}/attachments`, {
      method: 'POST',
      credentials: 'include',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: formData,
      isCustomErrorHandler: true,
    });
  }
}

type CreateTaskDialogProps = {
  appeal: CitizenAppealDetail;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
};

export function CreateTaskDialog({ appeal, isOpen, onOpenChange }: CreateTaskDialogProps) {
  const accessToken = useAppSelector((state) => state.auth.accessToken);

  const [step, setStep] = useState<Step>('project');
  const [selectedProject, setSelectedProject] = useState<KanbanProjectNavItem | null>(null);
  const [boards, setBoards] = useState<ProjectBoard[]>([]);
  const [members, setMembers] = useState<ProjectMember[]>([]);
  const [selectedBoard, setSelectedBoard] = useState<ProjectBoard | null>(null);
  const [selectedColumn, setSelectedColumn] = useState<BoardColumn | null>(null);
  const [selectedAssigneeId, setSelectedAssigneeId] = useState<number | null>(null);
  const [dueDateInput, setDueDateInput] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [appealFiles, setAppealFiles] = useState<File[]>([]);
  const [isLoadingFiles, setIsLoadingFiles] = useState(false);
  const [loadingBoards, setLoadingBoards] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setStep('project');
    setSelectedProject(null);
    setBoards([]);
    setMembers([]);
    setSelectedBoard(null);
    setSelectedColumn(null);
    setSelectedAssigneeId(null);
    setDueDateInput('');
    setTitle(defaultTitle(appeal));
    setDescription(buildCitizenAppealCopyText(appeal));
    setAppealFiles([]);
    setIsLoadingFiles(false);
    setLoadingBoards(false);
    setIsSubmitting(false);
  }, [isOpen, appeal]);

  const handleSelectProject = useCallback(
    async (project: KanbanProjectNavItem) => {
      if (loadingBoards) return;
      setSelectedProject(project);
      setSelectedBoard(null);
      setSelectedColumn(null);
      setSelectedAssigneeId(null);
      setLoadingBoards(true);
      try {
        const data = await apiFetch<ProjectDetail>(`/spa/api/kanban/projects/${project.id}`, {
          method: 'GET',
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
          isCustomErrorHandler: true,
        });
        setBoards(sortBoards(data.boards));
        setMembers(data.members);
        setStep('board');
      } catch {
        toast.error('Не удалось загрузить доски проекта');
        setSelectedProject(null);
        setMembers([]);
      } finally {
        setLoadingBoards(false);
      }
    },
    [accessToken, loadingBoards],
  );

  const handleSelectBoard = (board: ProjectBoard) => {
    setSelectedBoard(board);
    setSelectedColumn(null);
    setStep('column');
  };

  const handleSelectColumn = (column: BoardColumn) => {
    setSelectedColumn(column);
    setStep('details');
  };

  const handleBackToProjects = useCallback(() => {
    setStep('project');
    setSelectedProject(null);
    setBoards([]);
    setMembers([]);
    setSelectedBoard(null);
    setSelectedColumn(null);
    setSelectedAssigneeId(null);
  }, []);

  const handleBackToBoards = useCallback(() => {
    setStep('board');
    setSelectedBoard(null);
    setSelectedColumn(null);
  }, []);

  const handleBackToColumn = useCallback(() => {
    setStep('column');
  }, []);

  const handleAddAppealFiles = async () => {
    if (isLoadingFiles || appealFiles.length > 0 || appeal.files.length === 0) return;

    setIsLoadingFiles(true);
    try {
      setAppealFiles(await downloadAppealFiles(appeal.files));
    } catch {
      toast.error('Не удалось скачать файлы обращения');
    } finally {
      setIsLoadingFiles(false);
    }
  };

  const handleSubmit = async () => {
    const trimmedTitle = title.trim();
    if (
      selectedProject == null
      || selectedBoard == null
      || selectedColumn == null
      || !trimmedTitle
      || isSubmitting
    ) {
      return;
    }

    setIsSubmitting(true);
    try {
      const body: Record<string, unknown> = {
        column_id: selectedColumn.id,
        title: trimmedTitle.slice(0, 500),
        description,
      };
      const dueDate = dateFromLocal(dueDateInput);
      if (dueDate) body.dueDate = dueDate;

      const created = await apiFetch<{ id: number }>('/spa/api/kanban/cards', {
        method: 'POST',
        credentials: 'include',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
        isCustomErrorHandler: true,
      });
      if (selectedAssigneeId != null) {
        await apiFetch(`/spa/api/kanban/cards/${created.id}/assignees`, {
          method: 'PUT',
          credentials: 'include',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ user_ids: [selectedAssigneeId] }),
          isCustomErrorHandler: true,
        });
      }
      if (appealFiles.length > 0) {
        try {
          await uploadCardAttachments(created.id, appealFiles, accessToken);
        } catch {
          toast.error('Задача создана, но не удалось прикрепить файлы');
          onOpenChange(false);
          return;
        }
      }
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
        : step === 'column'
          ? 'Выберите колонку'
          : 'Задача';

  const handleBack =
    step === 'details'
      ? handleBackToColumn
      : step === 'column'
        ? handleBackToBoards
        : handleBackToProjects;

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container placement="center">
        <Modal.Dialog className={step === 'details' ? 'max-w-lg' : 'max-w-md'}>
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
              <SelectBoard
                projectName={selectedProject.name}
                boards={boards}
                onSelect={handleSelectBoard}
              />
            ) : null}
            {step === 'column' && selectedProject && selectedBoard ? (
              <SelectColumn
                projectId={selectedProject.id}
                boardId={selectedBoard.id}
                boardTitle={selectedBoard.title}
                onSelect={handleSelectColumn}
                onError={handleBackToBoards}
              />
            ) : null}
            {step === 'details' && selectedProject && selectedBoard && selectedColumn ? (
              <TaskDetails
                projectName={selectedProject.name}
                boardTitle={selectedBoard.title}
                columnTitle={selectedColumn.title}
                members={members}
                assigneeId={selectedAssigneeId}
                dueDateInput={dueDateInput}
                title={title}
                description={description}
                disabled={isSubmitting}
                files={appeal.files}
                filesAdded={appealFiles.length > 0}
                filesLoading={isLoadingFiles}
                onAssigneeChange={setSelectedAssigneeId}
                onDueDateChange={setDueDateInput}
                onTitleChange={setTitle}
                onDescriptionChange={setDescription}
                onAddAppealFiles={() => void handleAddAppealFiles()}
              />
            ) : null}
          </Modal.Body>
          <Modal.Footer className="flex justify-between gap-2">
            {step !== 'project' ? (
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
              {step === 'details' ? (
                <Button
                  type="button"
                  variant="primary"
                  isDisabled={!title.trim() || isSubmitting || isLoadingFiles}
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
