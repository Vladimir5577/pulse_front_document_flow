'use client';

import Organizations from '@/features/Organizations';
import { RouteRoleGuard } from '@/components/RouteRoleGuard';

export default function OrganizationsPage() {
  return (
    <RouteRoleGuard>
      <Organizations />
    </RouteRoleGuard>
  );
}
