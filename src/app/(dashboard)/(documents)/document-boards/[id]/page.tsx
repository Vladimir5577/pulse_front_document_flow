'use client';

import { use } from 'react';

import { DocumentBoardEditor } from '@/features/DocumentsFlow/DocumentBoards/DocumentBoardEditor';

export default function DocumentBoardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const boardId = Number.parseInt(id, 10);
  if (!Number.isFinite(boardId) || boardId <= 0) {
    return <p className="p-4 text-sm">Некорректный идентификатор схемы</p>;
  }

  return <DocumentBoardEditor boardId={boardId} />;
}
