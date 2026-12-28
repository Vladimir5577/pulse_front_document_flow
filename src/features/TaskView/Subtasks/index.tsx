'use client';

import { Plus } from '@gravity-ui/icons';
import { Button, Label, ProgressBar, Spinner, TextArea, TextField } from '@heroui/react';
import { useIsMobile } from '@/hooks/useIsMobile';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from '@/components/Toast';
import { AUTOSEND_ON_BLUR_STORAGE_KEY } from '@/features/Settings/AutosendOnBlurToggle';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { useAppDispatch } from '@/redux/hooks';
import { createBoardCardSubtask } from '@/redux/taskView/thunks/subtasks';
import type { BoardCardDetail } from '@/types/features/projects';
import { SubtaskRow } from './SubtaskRow';

function preventInputBlur(e: React.MouseEvent) {
  e.preventDefault();
}

interface EditSubtasksProps {
  card: BoardCardDetail;
  cardId: number;
}

export function EditSubtasks({ card, cardId }: EditSubtasksProps) {
  const dispatch = useAppDispatch();
  const [getAutosendOnBlur] = useLocalStorage<boolean>(AUTOSEND_ON_BLUR_STORAGE_KEY);
  const isMobile = useIsMobile();
  const isArchived = card.isArchived === true;

  const [newTitle, setNewTitle] = useState('');
  const [isAdding, setIsAdding] = useState(false);

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const inputContainerRef = useRef<HTMLDivElement>(null);
  const pendingFocusRef = useRef(false);

  const subtasks = useMemo(
    () => [...(card.subtasks ?? [])].sort((a, b) => a.position - b.position),
    [card.subtasks],
  );

  const total = subtasks.length;
  const done = subtasks.filter((subtask) => subtask.isCompleted).length;
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;

  const focusInput = useCallback(() => {
    if (isMobile) return;

    requestAnimationFrame(() => {
      const input = inputRef.current;
      if (!input || input.disabled) return;
      input.focus();
      const len = input.value.length;
      input.setSelectionRange(len, len);
    });
  }, [isMobile]);

  useEffect(() => {
    if (isArchived) return;
    focusInput();
  }, [cardId, focusInput, isArchived]);

  useEffect(() => {
    if (!isAdding && pendingFocusRef.current) {
      pendingFocusRef.current = false;
      focusInput();
    }
  }, [focusInput, isAdding]);

  const handleAdd = useCallback(async () => {
    const title = newTitle.trim();
    if (!title || isAdding) return;

    setIsAdding(true);
    try {
      await dispatch(createBoardCardSubtask(cardId, title));
      setNewTitle('');
    } catch {
      toast.error('Не удалось добавить подзадачу');
    } finally {
      pendingFocusRef.current = true;
      setIsAdding(false);
    }
  }, [cardId, dispatch, isAdding, newTitle]);

  useEffect(() => {
    if (isArchived) return;

    const handlePointerDown = (event: PointerEvent) => {
      const container = inputContainerRef.current;
      if (!container || container.contains(event.target as Node)) return;
      if (isAdding) return;
      if (getAutosendOnBlur() !== true) return;

      if (newTitle.trim()) {
        void handleAdd();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown, true);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, true);
    };
  }, [getAutosendOnBlur, handleAdd, isAdding, isArchived, newTitle]);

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
              canEdit={!isArchived}
              cardId={cardId}
              subtask={subtask}
            />
          ))}
        </div>
      )}

      {!isArchived ? (
        <div ref={inputContainerRef} className="flex items-end gap-2">
          <TextField className="min-w-0 flex-1" name="new-subtask">
            <Label className="sr-only">Новая подзадача</Label>
            <TextArea
              ref={inputRef}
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
            onMouseDown={preventInputBlur}
            onPress={() => void handleAdd()}
          >
            {isAdding ? <Spinner color="current" size="sm" /> : <Plus className="size-4" />}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
