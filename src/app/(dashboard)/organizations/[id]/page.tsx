'use client';

import { use } from 'react';

import OrganizationsItem from '@/features/Organizations/OrganizationItem';

export default function OrganizationItemPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return <OrganizationsItem id={Number(id)} />;
}
