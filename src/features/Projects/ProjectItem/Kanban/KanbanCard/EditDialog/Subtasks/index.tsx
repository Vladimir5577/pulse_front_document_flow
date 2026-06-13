'use client';

import { Plus } from '@gravity-ui/icons';
import { Button, Label, ProgressBar, Spinner, TextArea, TextField } from '@heroui/react';
import { useMemo, useState } from 'react';
import { toast } from '@/components/Toast';
import { formatProjectMemberName } from '@/features/Projects/ProjectEdit/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { createBoardCardSubtask } from '@/redux/projects/projectsThunkSubtasks';
import type { BoardCardDetail } from '@/types/features/projects';
import { canEditKanbanCard } from '../Comments/chatUtils';
import { SubtaskRow } from './SubtaskRow';

interface EditSubtasksProps {
  card: BoardCardDetail;
  cardId: number;
}

export function EditSubtasks({ card, cardId }: EditSubtasksProps) {
  const dispatch = useAppDispatch();
  const project = useAppSelector((state) => state.projects.view.data);
  const members = useAppSelector((state) => state.projects.view.data?.members ?? []);

  const [newTitle, setNewTitle] = useState('');
  const [isAdding, setIsAdding] = useState(false);

  const canEdit = canEditKanbanCard(
    project?.memberRole,
    project?.isOwner ?? false,
    project?.isProjectAdmin ?? false,
  );

  const subtasks = useMemo(
    () => [...(card.subtasks ?? [])].sort((a, b) => a.position - b.position),
    [card.subtasks],
  );

  const total = subtasks.length;
  const done = subtasks.filter((subtask) => subtask.isCompleted).length;
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;

  const memberOptions = useMemo(
    () =>
      members
        .map((member) => {
          if (member.userId == null) return null;
          return { id: String(member.userId), label: formatProjectMemberName(member) };
        })
        .filter((option): option is { id: string; label: string } => option != null),
    [members],
  );

  const handleAdd = async () => {
    const title = newTitle.trim();
    if (!title || !canEdit || isAdding) return;

    setIsAdding(true);
    try {
      await dispatch(createBoardCardSubtask(cardId, title));
      setNewTitle('');
    } catch {
      toast.error('Не удалось добавить подзадачу');
    } finally {
      setIsAdding(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h6 className="text-foreground m-0 text-sm font-semibold">Подзадачи</h6>
        {total > 0 && (
          <span className="text-muted text-xs">
            {done}/{total}
          </span>
        )}
      </div>

      {total > 0 && (
        <ProgressBar
          aria-label="Прогресс подзадач"
          className="w-full"
          size="sm"
          value={percent}
        >
          <ProgressBar.Track>
            <ProgressBar.Fill />
          </ProgressBar.Track>
        </ProgressBar>
      )}

      {subtasks.length === 0 ? (
        <div className="text-muted text-sm">Нет подзадач</div>
      ) : (
        <div className="flex flex-col gap-2">
          {subtasks.map((subtask) => (
            <SubtaskRow
              key={subtask.id}
              canEdit={canEdit}
              cardId={cardId}
              memberOptions={memberOptions}
              subtask={subtask}
            />
          ))}
        </div>
      )}

      {canEdit ? (
        <div className="flex items-end gap-2">
          <TextField className="min-w-0 flex-1" name="new-subtask">
            <Label className="sr-only">Новая подзадача</Label>
            <TextArea
              className="min-h-9 w-full"
              disabled={isAdding}
              placeholder="Новая подзадача..."
              rows={2}
              value={newTitle}
              variant="secondary"
              onChange={(e) => setNewTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleAdd();
                }
              }}
            />
          </TextField>
          <Button
            isIconOnly
            aria-label="Добавить подзадачу"
            isDisabled={isAdding || newTitle.trim().length === 0}
            variant="primary"
            onPress={() => void handleAdd()}
          >
            {isAdding ? <Spinner color="current" size="sm" /> : <Plus className="size-4" />}
          </Button>
        </div>
      ) : (
        <p className="text-muted text-center text-sm">Недостаточно прав для изменения подзадач</p>
      )}
    </div>
  );
}
