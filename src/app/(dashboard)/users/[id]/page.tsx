'use client';

import { use } from 'react';

import UserItem from '@/features/Users/UserItem';

export default function UserItemPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return <UserItem id={Number(id)} />;
}
