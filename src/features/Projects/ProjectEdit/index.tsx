'use client';

import { Spinner } from '@heroui/react';
import { Pencil, Persons } from '@gravity-ui/icons';
import Link from 'next/link';
import { useEffect } from 'react';

import { BackLink } from '@/components/BackLink';
import { ProjectBoardsList } from '@/features/Projects/ProjectEdit/ProjectBoardsList';
import { ProjectMembersTable } from '@/features/Projects/ProjectEdit/ProjectMembersTable';
import { formatProjectOwnerName } from '@/features/Projects/ProjectEdit/utils';
import { formatDateTime } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { resetProjectView } from '@/redux/projects/projectsSlice';
import { fetchProjectById } from '@/redux/projects/projectsThunk';
import { Widget } from '@heroui-pro/react';
import { ProjectsNavbar } from '../ProjectsNavbar';

interface ProjectEditProps {
  id: number;
}

export default function ProjectEdit({ id }: ProjectEditProps) {
  const dispatch = useAppDispatch();
  const currentUser = useAppSelector((state) => state.auth.user);
  const { data: project, loading, error } = useAppSelector((state) => state.projects.view);

  useEffect(() => {
    void dispatch(fetchProjectById(id));
    return () => {
      dispatch(resetProjectView());
    };
  }, [dispatch, id]);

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
        <BackLink href={`/projects/${id}`} title="К проекту" />
        <p className="text-muted">{error ?? 'Проект не найден'}</p>
      </div>
    );
  }

  const isProjectAdmin = project.isProjectAdmin;

  return (
    <>
      <ProjectsNavbar projectId={project.id} projectName={project.name} />
      <div className="flex flex-col gap-4 p-2 md:p-6">
        <div> 
          <BackLink href={`/projects/${project.id}`} title="К проекту" /> 
        </div>
        <Widget className="w-full">
          <Widget.Header>
            <Widget.Title>Информация о проекте</Widget.Title>
          </Widget.Header>
          <Widget.Content className="flex flex-col gap-4">
            {project.description ? (
              <div>
                <p className="text-muted mb-1 text-sm font-medium">Описание</p>
                <p className="text-foreground text-sm whitespace-pre-wrap">{project.description}</p>
              </div>
            ) : null}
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
          </Widget.Content>
          {isProjectAdmin ? (
            <Widget.Footer className="justify-end">
              <Link
                href={`/projects/${id}/edit/details`}
                className="button button--secondary button--md inline-flex items-center gap-2"
              >
                <Pencil className="size-4" />
                Редактировать проект
              </Link>
            </Widget.Footer>
          ) : null}
        </Widget>

        <Widget className="w-full">
          <Widget.Header>
            <Widget.Title>Участники проекта</Widget.Title>
          </Widget.Header>
          <Widget.Content>
            <ProjectMembersTable
              project={project}
              currentUserId={currentUser?.id ?? null}
              isProjectAdmin={isProjectAdmin}
            />
          </Widget.Content>
          {isProjectAdmin ? (
            <Widget.Footer className="justify-end">
              <Link
                href={`/projects/${id}/edit/members`}
                className="button button--secondary button--md inline-flex items-center gap-2"
              >
                <Persons className="size-4" />
                Редактирование участников
              </Link>
            </Widget.Footer>
          ) : null}
        </Widget>

        <Widget className="w-full">
          <Widget.Header>
            <Widget.Title>Доски проекта</Widget.Title>
          </Widget.Header>
          <Widget.Content>
            <ProjectBoardsList
              projectId={id}
              boards={project.boards}
              isProjectAdmin={isProjectAdmin}
            />
          </Widget.Content>
        </Widget>
      </div>
    </>
  );
}
