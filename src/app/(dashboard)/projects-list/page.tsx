'use client';

import ProjectsList from '@/features/Projects/ProjectsList';
import { RouteRoleGuard } from '@/components/RouteRoleGuard';

export default function ProjectsListPage() {
  return (
    <RouteRoleGuard>
      <ProjectsList isReset />
    </RouteRoleGuard>
  );
}
