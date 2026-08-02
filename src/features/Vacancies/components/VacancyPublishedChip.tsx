'use client';

import { CircleCheck, EyeSlash } from '@gravity-ui/icons';
import { Chip } from '@heroui/react';

import { cn } from '@/lib/utils';

type VacancyPublishedChipProps = {
  isPublished: boolean;
  size?: 'sm' | 'md' | 'lg';
  /** Только иконка (для колонки ID). */
  iconOnly?: boolean;
};

export function VacancyPublishedChip({
  isPublished,
  size = 'sm',
  iconOnly = false,
}: VacancyPublishedChipProps) {
  const statusLabel = isPublished ? 'Опубликована' : 'Скрыта';
  const StatusIcon = isPublished ? CircleCheck : EyeSlash;

  return (
    <Chip
      size={size}
      color={isPublished ? 'success' : 'default'}
      variant={isPublished ? 'primary' : 'soft'}
      title={statusLabel}
      aria-label={statusLabel}
      className={cn(
        'shrink-0 flex-nowrap',
        iconOnly
          ? '!size-5 !min-w-5 !max-w-5 items-center justify-center gap-0 !rounded-full !p-0 leading-none'
          : 'max-w-full whitespace-nowrap',
        isPublished && '[--chip-fg:white]',
      )}
    >
      <StatusIcon
        className={cn(
          'shrink-0',
          iconOnly ? 'size-3' : 'size-3.5',
          isPublished && 'text-white',
        )}
      />
      {iconOnly ? null : (
        <Chip.Label
          className={cn(
            'whitespace-nowrap',
            isPublished && 'text-white',
          )}
        >
          {statusLabel}
        </Chip.Label>
      )}
    </Chip>
  );
}
