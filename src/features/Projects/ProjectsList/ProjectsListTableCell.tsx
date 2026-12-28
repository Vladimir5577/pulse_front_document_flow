'use client';

import { Chip } from '@heroui/react';
import Link from 'next/link';

import { formatPersonName } from '@/features/Projects/ProjectEdit/utils';
import { formatDateTime } from '@/lib/utils';
import type { ProjectListItem } from '@/types/features/projectsList';

export type ProjectsListTableColumnId =
  | 'id'
  | 'name'
  | 'owner'
  | 'membersCount'
  | 'boardsCount'
  | 'tasksCount'
  | 'createdAt'
  | 'status';

interface ProjectsListTableCellProps {
  columnId: ProjectsListTableColumnId;
  project: ProjectListItem;
}

const STATUS_LABEL: Record<ProjectListItem['status'], string> = {
  active: 'Активный',
  deleted: 'Удалённый',
};

export function ProjectsListTableCell({ columnId, project }: ProjectsListTableCellProps) {
  switch (columnId) {
    case 'id':
      return <span className="text-muted text-sm">{project.id}</span>;
    case 'name':
      return project.status === 'active' ? (
        <Link
          href={`/projects/${project.id}`}
          className="text-accent text-sm font-medium underline-offset-2 hover:underline"
        >
          {project.name}
        </Link>
      ) : (
        <span className="text-foreground text-sm font-medium">{project.name}</span>
      );
    case 'owner':
      return <span className="text-muted text-sm">{formatPersonName(project.owner)}</span>;
    case 'membersCount':
      return <span className="text-muted text-sm tabular-nums">{project.membersCount}</span>;
    case 'boardsCount':
      return <span className="text-muted text-sm tabular-nums">{project.boardsCount}</span>;
    case 'tasksCount':
      return <span className="text-muted text-sm tabular-nums">{project.tasksCount}</span>;
    case 'createdAt':
      return (
        <span className="text-muted text-sm tabular-nums">{formatDateTime(project.createdAt)}</span>
      );
    case 'status':
      return (
        <Chip
          size="sm"
          variant="secondary"
          className={project.status === 'deleted' ? 'text-danger' : undefined}
        >
          {STATUS_LABEL[project.status]}
        </Chip>
      );
    default:
      return null;
  }
}
