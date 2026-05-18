import { ArrowLeft } from '@gravity-ui/icons';
import Link from 'next/link';
import React from 'react';

interface Props {
  title: string;
  href: string;
}

export function BackLink({ title, href }: Props) {
  return (
    <Link
      href={href}
      prefetch={false}
      className="text-[var(--color-accent)] visited:text-[var(--color-accent)] flex min-w-0 max-w-fit items-center gap-2 rounded-md text-sm font-bold underline-offset-4 outline-none transition-opacity hover:underline hover:decoration-[color:var(--color-accent)] hover:opacity-90 focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar"
      aria-label="Назад"
    >
      <ArrowLeft className="size-4 min-w-[20px]"/>
      <span className="truncate">{title.trim()}</span>
    </Link>
  );
}