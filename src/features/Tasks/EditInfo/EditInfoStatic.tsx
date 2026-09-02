'use client';

import { formatDateTime } from '@/lib/utils';
import { useAppSelector } from '@/redux/hooks';
import type { BoardCardCreatedBy } from '@/types/features/projects';

function formatPerson(person: BoardCardCreatedBy | null | undefined): string {
  if (!person) return '—';
  const name = [person.lastname, person.firstname].filter(Boolean).join(' ');
  return name || '—';
}

export function EditInfoStatic() {
  const card = useAppSelector((state) => state.projects.cardView.data);

  return (
    <div className="border-separator flex flex-col gap-2 border-t pt-4">
      <div className="flex gap-2 text-sm">
        <span className="text-muted shrink-0">Автор:</span>
        <span>{formatPerson(card?.createdBy)}</span>
      </div>
      <div className="flex gap-2 text-sm">
        <span className="text-muted shrink-0">Создана:</span>
        <span>{formatDateTime(card?.createdAt)}</span>
      </div>
      <div className="flex gap-2 text-sm">
        <span className="text-muted shrink-0">Изменена:</span>
        <span>{formatDateTime(card?.updatedAt)}</span>
      </div>
      {card?.completedAt ? (
        <>
          <div className="flex gap-2 text-sm">
            <span className="text-muted shrink-0">Выполнил:</span>
            <span>{formatPerson(card.completedBy)}</span>
          </div>
          <div className="flex gap-2 text-sm">
            <span className="text-muted shrink-0">Выполнена:</span>
            <span>{formatDateTime(card.completedAt)}</span>
          </div>
        </>
      ) : null}
    </div>
  );
}
