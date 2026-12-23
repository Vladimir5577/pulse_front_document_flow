'use client';

import { useRouter } from 'next/navigation';
import { Suspense, useCallback } from 'react';

import Users from '@/features/Users';
import { useUsersPageUrl } from '@/features/Users/hooks/useUsersPageUrl';
import type { UserListItem } from '@/types/features/users';

function UsersPageContent() {
  const router = useRouter();
  const urlSync = useUsersPageUrl();
  const handleUserClick = useCallback(
    (user: UserListItem) => router.push(`/users/${user.id}`),
    [router],
  );

  return <Users isReset showRoleFilter urlSync={urlSync} onUserClick={handleUserClick} />;
}

export default function UsersPage() {
  return (
    <Suspense fallback={null}>
      <UsersPageContent />
    </Suspense>
  );
}
