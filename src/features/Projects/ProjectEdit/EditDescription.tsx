'use client';

import { Button, Input, Label, TextArea, TextField } from '@heroui/react';
import { useEffect, useState } from 'react';

import { toast } from '@/components/Toast';
import { formatProjectOwnerName } from '@/features/Projects/ProjectEdit/utils';
import { formatDateTime } from '@/lib/utils';
import { useAppDispatch } from '@/redux/hooks';
import { updateProject } from '@/redux/projects/thunks/project';
import type { ProjectDetail } from '@/types/features/projects';

interface EditDescriptionProps {
  project: ProjectDetail;
}

export function EditDescription({ project }: EditDescriptionProps) {
  const dispatch = useAppDispatch();
  const [name, setName] = useState(project.name);
  const [description, setDescription] = useState(project.description ?? '');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setName(project.name);
    setDescription(project.description ?? '');
  }, [project]);

  const handleReset = () => {
    setName(project.name);
    setDescription(project.description ?? '');
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (isSaving) return;

    const trimmedName = name.trim();
    if (!trimmedName) {
      toast.error('Название проекта обязательно');
      return;
    }

    const trimmedDescription = description.trim();
    const nextDescription = trimmedDescription === '' ? null : trimmedDescription;
    const descriptionUnchanged = nextDescription === (project.description ?? null);
    if (trimmedName === project.name && descriptionUnchanged) {
      toast.info('Изменений нет');
      return;
    }

    setIsSaving(true);
    void dispatch(
      updateProject(project.id, {
        name: trimmedName,
        description: nextDescription,
      }),
    )
      .then((updated) => {
        if (updated) toast.success('Проект обновлён');
      })
      .catch(() => {
        // apiFetch уже показал тост; без catch это уходило в unhandledrejection
      })
      .finally(() => {
        setIsSaving(false);
      });
  };

  return (
    <form className="flex w-full flex-col gap-4" onSubmit={handleSubmit}>
      <TextField isRequired className="w-full" name="name">
        <Label>Название проекта</Label>
        <Input
          disabled={isSaving}
          maxLength={255}
          placeholder="Название"
          value={name}
          variant="secondary"
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => setName(e.target.value)}
        />
      </TextField>

      <TextField className="w-full" name="description">
        <Label>Описание проекта / Инструкции</Label>
        <TextArea
          disabled={isSaving}
          placeholder="Описание проекта"
          rows={4}
          value={description}
          variant="secondary"
          onChange={(e) => setDescription(e.target.value)}
        />
      </TextField>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <p className="text-muted mb-1 text-sm font-medium">Владелец</p>
          <p className="text-foreground text-sm">{formatProjectOwnerName(project.owner)}</p>
        </div>
        <div>
          <p className="text-muted mb-1 text-sm font-medium">Создан</p>
          <p className="text-foreground text-sm">{formatDateTime(project.createdAt)}</p>
        </div>
      </div>

      <div className="flex flex-wrap justify-end gap-2">
        <Button isDisabled={isSaving} type="submit" variant="primary">
          {isSaving ? 'Сохранение…' : 'Сохранить'}
        </Button>
        <Button isDisabled={isSaving} variant="tertiary" onPress={handleReset}>
          Отмена
        </Button>
      </div>
    </form>
  );
}
