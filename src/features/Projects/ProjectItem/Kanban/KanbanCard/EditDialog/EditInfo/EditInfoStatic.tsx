'use client';

import { formatDateTime } from '@/lib/utils';
import { useAppSelector } from '@/redux/hooks';
import type { BoardCardDetail } from '@/types/features/projects';

function formatAuthor(card: BoardCardDetail | null | undefined): string {
  const author = card?.createdBy;
  if (!author) return '—';
  const name = [author.lastname, author.firstname].filter(Boolean).join(' ');
  return name || '—';
}

export function EditInfoStatic() {
  const card = useAppSelector((state) => state.projects.cardView.data);

  return (
    <div className="border-separator flex flex-col gap-2 border-t pt-4">
      <div className="flex gap-2 text-sm">
        <span className="text-muted shrink-0">Автор:</span>
        <span>{formatAuthor(card)}</span>
      </div>
      <div className="flex gap-2 text-sm">
        <span className="text-muted shrink-0">Создана:</span>
        <span>{formatDateTime(card?.createdAt)}</span>
      </div>
      <div className="flex gap-2 text-sm">
        <span className="text-muted shrink-0">Изменена:</span>
        <span>{formatDateTime(card?.updatedAt)}</span>
      </div>
    </div>
  );
}
