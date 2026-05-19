'use client';

import { use } from 'react';

import ProjectItem from '@/featurers/Projects/ProjectItem';

export default function ProjectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return <ProjectItem id={Number(id)} />;
}
