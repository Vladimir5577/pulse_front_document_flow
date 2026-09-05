'use client';

import Roles from '@/features/Roles';
import { RouteRoleGuard } from '@/components/RouteRoleGuard';

export default function RolesPage() {
  return (
    <RouteRoleGuard>
      <Roles />
    </RouteRoleGuard>
  );
}
