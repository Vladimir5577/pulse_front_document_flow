'use client';

import { Check, TrashBin } from '@gravity-ui/icons';
import { Button, Input, Skeleton, Spinner } from '@heroui/react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ButtonIcon } from '@/components/ButtonIcon';
import { useConfirm } from '@/components/Dialog';
import { isActionAllowed, showRightsDeniedModal } from '@/features/Projects/utils/rightsUtils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  createBoardLabel,
  deleteBoardLabel,
  fetchBoardLabels,
  toggleCardLabel,
} from '@/redux/taskView/thunks/labels';
import type { BoardCardLabel } from '@/types/features/projects';
import { ColumnColorPalette } from '../KanbanColumn/ColumnColorPalette';
import { resolveColor } from '../../../utils/columnColor';

export interface CardLabelsPickerPanelProps {
  projectId: number;
  boardId: number;
  cardId: number;
  cardLabels: BoardCardLabel[];
  isDisabled?: boolean;
  memberRole?: string | null;
}

export function KanbanStickerMenuLabelsPanel({
  projectId,
  boardId,
  cardId,
  cardLabels,
  isDisabled = false,
  memberRole: memberRoleProp,
}: CardLabelsPickerPanelProps) {
  const dispatch = useAppDispatch();
  const confirmDialog = useConfirm();
  const viewMemberRole = useAppSelector((state) => state.projects.view.data?.memberRole);
  const memberRole = memberRoleProp ?? viewMemberRole;
  const cachedLabels = useAppSelector((state) => {
    const board = state.projects.boardView.data;
    if (!board || board.id !== boardId || board.labels == null) return undefined;
    return board.labels;
  });

  const cardLabelIds = useMemo(
    () => new Set(cardLabels.map((label) => label.id)),
    [cardLabels],
  );

  const [boardLabels, setBoardLabels] = useState<BoardCardLabel[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isToggling, setIsToggling] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [deletingLabelId, setDeletingLabelId] = useState<number | null>(null);
  const [newLabelName, setNewLabelName] = useState('');
  const [newLabelColor, setNewLabelColor] = useState<string>('bg-primary');

  const loadBoardLabels = useCallback(async () => {
    setIsLoading(true);
    try {
      const labels = await dispatch(fetchBoardLabels(projectId, boardId));
      setBoardLabels(labels);
    } finally {
      setIsLoading(false);
    }
  }, [boardId, dispatch, projectId]);

  useEffect(() => {
    if (cachedLabels != null) {
      setBoardLabels(cachedLabels);
      return;
    }
    void loadBoardLabels();
  }, [cachedLabels, loadBoardLabels]);

  const handleToggleLabel = async (label: BoardCardLabel) => {
    if (isToggling || isDisabled) return;

    setIsToggling(true);
    try {
      await dispatch(toggleCardLabel(projectId, boardId, cardId, label));
    } finally {
      setIsToggling(false);
    }
  };

  const handleDeleteLabel = async (label: BoardCardLabel) => {
    if (deletingLabelId != null || isDisabled) return;

    if (!isActionAllowed('label_delete', memberRole)) {
      showRightsDeniedModal(true);
      return;
    }

    const confirmed = await confirmDialog({
      title: 'Удалить метку?',
      message: `Метка «${label.name}» будет удалена со всех карточек без возможности восстановления.`,
      confirmLabel: 'Удалить',
      danger: true,
    });
    if (!confirmed) return;

    setDeletingLabelId(label.id);
    try {
      await dispatch(deleteBoardLabel(projectId, boardId, label.id));
      setBoardLabels((prev) => prev.filter((item) => item.id !== label.id));
    } finally {
      setDeletingLabelId(null);
    }
  };

  const handleCreateLabel = async () => {
    const name = newLabelName.trim();
    if (!name || isCreating || isDisabled) return;

    setIsCreating(true);
    try {
      const created = await dispatch(
        createBoardLabel(projectId, boardId, { name, color: newLabelColor }),
      );
      if (created) {
        setNewLabelName('');
        setNewLabelColor('bg-primary');
        await loadBoardLabels();
      }
    } finally {
      setIsCreating(false);
    }
  };

  const isBusy = isLoading || isToggling || isCreating || deletingLabelId != null;

  return (
    <>
      <div className="max-h-36 space-y-1 overflow-y-auto">
        {isLoading ? (
          <div aria-busy="true" aria-label="Загрузка меток" className="space-y-1">
            {Array.from({ length: 2 }, (_, index) => (
              <div key={index} className="flex items-center gap-1 px-1 py-0.5">
                <Skeleton className="h-5 flex-1 rounded-[calc(var(--radius)*infinity)]" />
                <Skeleton className="size-8 shrink-0 rounded-md" />
              </div>
            ))}
          </div>
        ) : boardLabels.length ? (
          boardLabels.map((label) => {
            const isActive = cardLabelIds.has(label.id);
            const isDeleting = deletingLabelId === label.id;
            return (
              <div
                key={label.id}
                className="hover:bg-surface-secondary flex w-full items-center gap-1 rounded-lg px-1 py-0.5 transition-colors"
              >
                <button
                  type="button"
                  disabled={isBusy || isDisabled}
                  className="flex min-w-0 flex-1 items-center rounded-md px-1 py-0.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50"
                  onClick={() => void handleToggleLabel(label)}
                >
                  <span
                    className="text-accent-foreground inline-flex max-w-full truncate rounded-[calc(var(--radius)*infinity)] px-2 py-0.5 text-xs font-medium"
                    style={{ backgroundColor: resolveColor(label.color) }}
                  >
                    {label.name}
                  </span>
                </button>
                {isDeleting ? (
                  <Spinner aria-label="Удаление метки" color="accent" size="sm" />
                ) : (
                  <ButtonIcon
                    label={`Удалить метку «${label.name}»`}
                    className="min-w-8 shrink-0 w-[25px] h-[25px]"
                    isDisabled={isBusy || isDisabled}
                    size="sm"
                    variant="ghost"
                    onPress={() => void handleDeleteLabel(label)}
                  >
                    <TrashBin className="size-3.5 text-muted" />
                  </ButtonIcon>
                )}
                {isActive ?
                  <Check
                    onClick={() => void handleToggleLabel(label)}
                    className="text-accent size-4 shrink-0" /> : null
                }
              </div>
            );
          })
        ) : (
          <p className="text-muted py-2 text-center text-sm">На доске пока нет меток</p>
        )}
      </div>

      <div className="border-separator mt-3 space-y-2 border-t pt-3">
        <Input
          className="w-full"
          aria-label="Название новой метки"
          disabled={isBusy || isDisabled}
          placeholder="Новая метка"
          value={newLabelName}
          variant="secondary"
          onChange={(e) => setNewLabelName(e.target.value)}
        />
        <ColumnColorPalette
          activeColor={newLabelColor}
          disabled={isBusy || isDisabled}
          onSelect={setNewLabelColor}
        />
        <Button
          className="w-full"
          isDisabled={isBusy || isDisabled || !newLabelName.trim()}
          size="sm"
          variant="primary"
          onPress={() => void handleCreateLabel()}
        >
          {isCreating ? 'Создание…' : 'Создать'}
        </Button>
      </div>
    </>
  );
}
