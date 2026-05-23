'use client';

import { use } from 'react';

import ProjectEditMembers from '@/features/Projects/ProjectEdit/ProjectEditMembers';

export default function ProjectEditMembersPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return <ProjectEditMembers id={Number(id)} />;
}
