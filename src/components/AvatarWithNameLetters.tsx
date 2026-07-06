'use client';

import { Avatar } from '@heroui/react';
import { cn } from '@/lib/utils';

/** «Фамилия Имя …» → инициалы: первая буква фамилии + первая буква имени. */
function getNameInitials(displayName: string): string {
  const parts = displayName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0]![0] ?? '?';
  const [lastname, firstname] = parts;
  return `${lastname![0] ?? ''}${firstname![0] ?? ''}` || '?';
}

interface AvatarWithNameLettersProps {
  name: string;
  avatarUrl?: string | null;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function AvatarWithNameLetters({
  name,
  avatarUrl,
  className,
  size = 'md',
}: AvatarWithNameLettersProps) {
  return (
    <Avatar title={name} className={cn('ring-background size-5 ring-2', className)} size={size}>
      {avatarUrl ? <Avatar.Image alt={name} src={avatarUrl} /> : null}
      <Avatar.Fallback className="text-xs">{getNameInitials(name)}</Avatar.Fallback>
    </Avatar>
  );
}
