'use client';

import { Button, Input, Label, Spinner, TextArea, TextField } from '@heroui/react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';

import { BackLink } from '@/components/BackLink';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { resetProjectView } from '@/redux/projects/projectsSlice';
import { fetchProjectById, updateProject } from '@/redux/projects/projectsThunk';
import { Widget } from '@heroui-pro/react';
import { ProjectsNavbar } from '@/features/Projects/ProjectsNavbar';

interface ProjectEditDetailsProps {
  id: number;
}

export default function ProjectEditDetails({ id }: ProjectEditDetailsProps) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { data: project, loading, error } = useAppSelector((state) => state.projects.view);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    void dispatch(fetchProjectById(id));
    return () => {
      dispatch(resetProjectView());
    };
  }, [dispatch, id]);

  useEffect(() => {
    if (!project || project.id !== id) return;
    setName(project.name);
    setDescription(project.description ?? '');
  }, [project, id]);

  if (loading) {
    return (
      <div className="flex min-h-64 items-center justify-center p-6">
        <Spinner size="lg" color="accent" />
      </div>
    );
  }

  if (error || !project || project.id !== id) {
    return (
      <div className="flex flex-col gap-4 p-2 md:p-6">
        <BackLink href={`/projects/${id}/edit`} title="К проекту" />
        <p className="text-muted">{error ?? 'Проект не найден'}</p>
      </div>
    );
  }

  if (!project.isProjectAdmin) {
    return (
      <div className="flex flex-col gap-4 p-2 md:p-6">
        <BackLink href={`/projects/${id}`} title="К канбану" />
        <p className="text-muted">Недостаточно прав для редактирования проекта.</p>
      </div>
    );
  }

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
      router.push(`/projects/${id}/edit`);
      return;
    }

    setIsSaving(true);
    void dispatch(
      updateProject(id, {
        name: trimmedName,
        description: nextDescription,
      }),
    )
      .then(() => {
        toast.success('Проект обновлён');
        router.push(`/projects/${id}/edit`);
      })
      .catch(() => {
        // toast показывает apiFetch
      })
      .finally(() => {
        setIsSaving(false);
      });
  };

  return (
    <>
      <ProjectsNavbar projectId={project.id} projectName={project.name} />
      <div className="flex flex-col gap-4 p-2 md:p-6">
        <Widget className="w-full">
          <Widget.Header>
            <Widget.Title>{project.name}</Widget.Title>
          </Widget.Header>
          <Widget.Content>
            <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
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
                <Label>Описание</Label>
                <TextArea
                  disabled={isSaving}
                  placeholder="Описание проекта"
                  rows={4}
                  value={description}
                  variant="secondary"
                  onChange={(e) => setDescription(e.target.value)}
                />
              </TextField>

              <div className="flex flex-wrap justify-end gap-2">
                <Button isDisabled={isSaving} type="submit" variant="primary">
                  {isSaving ? 'Сохранение…' : 'Сохранить'}
                </Button>
                <Button isDisabled={isSaving} variant="tertiary" onPress={() => router.push(`/projects/${id}/edit`)}>
                  Отмена
                </Button>
              </div>
            </form>
          </Widget.Content>
        </Widget>
      </div>
    </>
  );
}
