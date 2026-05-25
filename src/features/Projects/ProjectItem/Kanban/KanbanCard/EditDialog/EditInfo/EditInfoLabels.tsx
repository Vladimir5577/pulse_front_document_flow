'use client';

import { Chip } from '@heroui/react';
import { useAppSelector } from '@/redux/hooks';
import { InfoFieldLabel } from './components/InfoFieldLabel';

export function EditInfoLabels() {
  const labels = useAppSelector((state) => state.projects.cardView.data?.labels ?? []);

  return (
    <div>
      <InfoFieldLabel>Метки</InfoFieldLabel>
      {labels.length ? (
        <div className="flex flex-wrap gap-1.5">
          {labels.map((label) => (
            <Chip key={label.id} size="sm" variant="secondary">
              {label.name}
            </Chip>
          ))}
        </div>
      ) : (
        <p className="text-muted text-sm">Нет меток</p>
      )}
    </div>
  );
}
