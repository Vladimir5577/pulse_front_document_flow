'use client';

import { Avatar } from '@heroui/react';
import { useAppSelector } from '@/redux/hooks';
import { InfoFieldLabel } from './components/InfoFieldLabel';

export function EditInfoExecutor() {
  const assignees = useAppSelector((state) => state.projects.cardView.data?.assignees ?? []);

  return (
    <div>
      <InfoFieldLabel>Исполнитель</InfoFieldLabel>
      {assignees.length ? (
        <div className="flex flex-wrap items-center gap-2">
          {assignees.map((assignee) => (
            <span key={assignee.id} className="inline-flex items-center gap-1.5 text-sm">
              <Avatar className="size-6" size="sm">
                <Avatar.Fallback>{assignee.name[0]}</Avatar.Fallback>
              </Avatar>
              {assignee.name}
            </span>
          ))}
        </div>
      ) : (
        <p className="text-muted text-sm">Не назначены</p>
      )}
    </div>
  );
}
