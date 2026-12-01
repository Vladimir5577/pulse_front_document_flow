'use client';

import { Plus } from '@gravity-ui/icons';
import { Button, Chip, Label } from '@heroui/react';

import { usePrompt } from '@/components/Dialog';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { createArchiveTag } from '@/redux/archive/archiveThunk';

type ArchiveTagPickerProps = {
  value: number[];
  onChange: (tagIds: number[]) => void;
  /** Можно ли заводить новые теги — только сотрудник группы. */
  canCreate: boolean;
  isDisabled?: boolean;
};

/** Теги группы чипами: клик — выбрать/снять. Теги у каждой группы свои. */
export function ArchiveTagPicker({ value, onChange, canCreate, isDisabled }: ArchiveTagPickerProps) {
  const dispatch = useAppDispatch();
  const tags = useAppSelector((state) => state.archive.tags);
  const promptDialog = usePrompt();

  const toggle = (id: number) =>
    onChange(value.includes(id) ? value.filter((tagId) => tagId !== id) : [...value, id]);

  const handleCreate = async () => {
    const name = await promptDialog({
      title: 'Новый тег',
      label: 'Название',
      placeholder: 'Например: Акты 2026',
      confirmLabel: 'Создать',
      required: true,
    });
    if (!name?.trim()) return;
    try {
      const tag = await dispatch(createArchiveTag(name.trim()));
      onChange([...value, tag.id]);
    } catch {
      // apiFetch уже показал тост
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <Label>Теги</Label>
      <div className="flex flex-wrap gap-1.5">
        {tags.length === 0 && !canCreate ? <span className="text-muted text-sm">Тегов пока нет</span> : null}
        {tags.map((tag) => {
          const isSelected = value.includes(tag.id);
          return (
            <Button
              key={tag.id}
              size="sm"
              variant="ghost"
              className="h-auto min-w-0 p-0"
              isDisabled={isDisabled}
              aria-pressed={isSelected}
              onPress={() => toggle(tag.id)}
            >
              <Chip size="sm" variant={isSelected ? 'primary' : 'soft'} color={isSelected ? 'accent' : 'default'}>
                <Chip.Label>{tag.name}</Chip.Label>
              </Chip>
            </Button>
          );
        })}
        {canCreate ? (
          <Button size="sm" variant="tertiary" isDisabled={isDisabled} onPress={() => void handleCreate()}>
            <Plus className="size-3.5" />
            Тег
          </Button>
        ) : null}
      </div>
    </div>
  );
}
