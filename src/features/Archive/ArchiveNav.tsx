'use client';

import { Button } from '@heroui/react';
import { usePathname, useRouter } from 'next/navigation';

import { cn } from '@/lib/utils';
import { useAppSelector } from '@/redux/hooks';

const NAV_LINK_CLASS =
  'rounded-xl bg-surface font-semibold text-accent backdrop-blur-md hover:bg-surface/90 hover:underline underline-offset-2';

const NAV_LINKS = [
  { href: '/archive', label: 'Документы' },
  { href: '/archive/admin', label: 'Управление' },
] as const;

/** Переключатель «Документы / Управление» — только для админа архива. */
export function ArchiveNav({ className }: { className?: string }) {
  const router = useRouter();
  const pathname = usePathname().replace(/\/+$/, '');
  const isAdmin = useAppSelector((state) => state.archive.isAdmin);

  if (!isAdmin) return null;

  return (
    <nav className={cn('flex flex-wrap gap-2', className)} aria-label="Архив">
      {NAV_LINKS.map((link) => {
        const isActive = pathname === link.href;
        return (
          <Button
            key={link.href}
            size="sm"
            variant="ghost"
            className={cn(NAV_LINK_CLASS, isActive && 'underline decoration-1')}
            aria-current={isActive ? 'page' : undefined}
            onPress={() => router.push(link.href)}
          >
            {link.label}
          </Button>
        );
      })}
    </nav>
  );
}
