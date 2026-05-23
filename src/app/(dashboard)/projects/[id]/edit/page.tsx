'use client';

import { use } from 'react';

import ProjectEdit from '@/features/Projects/ProjectEdit';

export default function ProjectEditPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return <ProjectEdit id={Number(id)} />;
}
