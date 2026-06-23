'use client';

import { Check } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, Input, ListBox, Popover, Select, Spinner } from '@heroui/react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  createBoardLabel,
  fetchBoardLabels,
  toggleCardLabel,
} from '@/redux/projects/projectsThunkLabels';
import type { BoardCardLabel } from '@/types/features/projects';
import { KANBAN_COLOR_OPTIONS, resolveColor } from '../../../../../utils/columnColor';

interface PopoverAddCardLabelProps {
  projectId: number;
  boardId: number;
  cardId: number;
  isDisabled?: boolean;
}

export function PopoverAddCardLabel({
  projectId,
  boardId,
  cardId,
  isDisabled = false,
}: PopoverAddCardLabelProps) {
  const dispatch = useAppDispatch();
  const cardLabels = useAppSelector(
    (state) => state.projects.cardView.data?.labels ?? [],
  );
  const cardLabelIds = useMemo(
    () => new Set(cardLabels.map((label) => label.id)),
    [cardLabels],
  );

  const [isOpen, setIsOpen] = useState(false);
  const [boardLabels, setBoardLabels] = useState<BoardCardLabel[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isToggling, setIsToggling] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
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
    if (isOpen) {
      void loadBoardLabels();
    } else {
      setNewLabelName('');
      setNewLabelColor('bg-primary');
    }
  }, [isOpen, loadBoardLabels]);

  const handleToggleLabel = async (label: BoardCardLabel) => {
    if (isToggling || isDisabled) return;

    setIsToggling(true);
    try {
      await dispatch(toggleCardLabel(projectId, boardId, cardId, label));
    } finally {
      setIsToggling(false);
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

  const isBusy = isLoading || isToggling || isCreating;

  return (
    <Popover isOpen={isOpen} onOpenChange={setIsOpen}>
      <Popover.Trigger>
        <Button isDisabled={isDisabled} size="md" variant="primary">
          Добавить метку
        </Button>
      </Popover.Trigger>
      <Popover.Content className="min-w-[280px]" placement="bottom start">
        <Popover.Dialog className="p-3">
          <div className="max-h-36 space-y-1 overflow-y-auto">
            {isLoading ? (
              <div className="flex justify-center py-4">
                <Spinner aria-label="Загрузка меток" color="accent" size="sm" />
              </div>
            ) : boardLabels.length ? (
              boardLabels.map((label) => {
                const isActive = cardLabelIds.has(label.id);
                return (
                  <button
                    key={label.id}
                    type="button"
                    disabled={isBusy || isDisabled}
                    className="hover:bg-surface-secondary flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50"
                    onClick={() => void handleToggleLabel(label)}
                  >
                    <span
                      className="text-accent-foreground inline-flex max-w-[calc(100%-1.5rem)] truncate rounded-[calc(var(--radius)*infinity)] px-2 py-0.5 text-sm font-medium"
                      style={{ backgroundColor: resolveColor(label.color) }}
                    >
                      {label.name}
                    </span>
                    {isActive ? <Check className="text-accent size-4 shrink-0" /> : null}
                  </button>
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
              placeholder="Название…"
              value={newLabelName}
              variant="secondary"
              onChange={(e) => setNewLabelName(e.target.value)}
            />
            <Select
              aria-label="Цвет метки"
              isDisabled={isBusy || isDisabled}
              value={newLabelColor}
              variant="secondary"
              onChange={(key: Key | null) => {
                if (key != null) setNewLabelColor(String(key));
              }}
            >
              <Select.Trigger>
                <Select.Value />
                <Select.Indicator />
              </Select.Trigger>
              <Select.Popover>
                <ListBox>
                  {KANBAN_COLOR_OPTIONS.map((option) => (
                    <ListBox.Item key={option.id} id={option.id} textValue={option.label}>
                      {option.label}
                      <ListBox.ItemIndicator />
                    </ListBox.Item>
                  ))}
                </ListBox>
              </Select.Popover>
            </Select>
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
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
}
