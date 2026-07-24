'use client';

import { Chip } from '@heroui/react';

type VacancyPublishedChipProps = {
  isPublished: boolean;
  size?: 'sm' | 'md' | 'lg';
};

export function VacancyPublishedChip({
  isPublished,
  size = 'sm',
}: VacancyPublishedChipProps) {
  return (
    <Chip
      size={size}
      color={isPublished ? 'success' : 'default'}
      variant={isPublished ? 'primary' : 'soft'}
      className={[
        'max-w-full shrink-0 flex-nowrap whitespace-nowrap',
        isPublished ? '[--chip-fg:white]' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <Chip.Label className="whitespace-nowrap">
        {isPublished ? 'Опубликована' : 'Скрыта'}
      </Chip.Label>
    </Chip>
  );
}
