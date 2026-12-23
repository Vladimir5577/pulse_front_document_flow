'use client';

import { ArrowLeft } from '@gravity-ui/icons';
import { buttonVariants } from '@heroui/react';
import Link from 'next/link';

import { cn } from '@/lib/utils';

interface Props {
  title: string;
  href: string;
  surface?: boolean;
  className?: string;
}

export function BackLink({ title, href, surface = false, className }: Props) {
  return (
    <Link
      href={href}
      prefetch={false}
      className={cn(
        surface
          ? cn(
            buttonVariants({ size: 'sm', variant: 'ghost' }),
            'max-w-full w-fit rounded-xl bg-surface font-semibold text-accent backdrop-blur-md hover:bg-surface/90 hover:underline underline-offset-2',
          )
          : 'text-[var(--color-accent)] visited:text-[var(--color-accent)] flex min-w-0 max-w-fit items-center gap-2 rounded-md text-sm font-bold underline-offset-4 outline-none transition-opacity hover:underline hover:decoration-[color:var(--color-accent)] hover:opacity-90 focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar',
        className,
      )}
      aria-label="Назад"
    >
      <ArrowLeft className={surface ? 'size-4 shrink-0' : 'size-4 min-w-[20px]'} />
      <span className="truncate">{title.trim()}</span>
    </Link>
  );
}