'use client';

import { use } from 'react';

import { NewsDetail } from '@/features/News/NewsDetail';

export default function NewsDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const postId = Number.parseInt(id, 10);

  if (!Number.isFinite(postId) || postId <= 0) {
    return <p className="p-4 text-sm">Некорректный идентификатор публикации</p>;
  }

  return <NewsDetail postId={postId} />;
}
