'use client';

import { use } from 'react';

import ProjectEditDetails from '@/features/Projects/ProjectEdit/ProjectEditDetails';

export default function ProjectEditDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return <ProjectEditDetails id={Number(id)} />;
}
