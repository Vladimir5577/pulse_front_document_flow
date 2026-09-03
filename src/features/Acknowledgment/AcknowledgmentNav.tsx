'use client';

import { Button } from '@heroui/react';
import { usePathname, useRouter } from 'next/navigation';

import { cn } from '@/lib/utils';
import { useAppSelector } from '@/redux/hooks';

import { hasAckOfficeRole } from './constants';

const NAV_LINK_CLASS =
  'rounded-xl bg-surface font-semibold text-accent backdrop-blur-md hover:bg-surface/90 hover:underline underline-offset-2';

const NAV_ACTIVE_CLASS = 'underline decoration-1';

const NAV_LINKS: ReadonlyArray<{
  href: string;
  label: string;
  officeOnly: boolean;
  match: (path: string) => boolean;
}> = [
  {
    href: '/acknowledgment',
    label: 'Мне',
    officeOnly: false,
    match: (path) => path === '/acknowledgment' || /^\/acknowledgment\/\d+$/.test(path),
  },
  {
    href: '/acknowledgment/admin',
    label: 'Реестр',
    officeOnly: true,
    match: (path) =>
      path.startsWith('/acknowledgment/admin') && !path.startsWith('/acknowledgment/admin/categories'),
  },
  {
    href: '/acknowledgment/admin/categories',
    label: 'Категории',
    officeOnly: true,
    match: (path) => path.startsWith('/acknowledgment/admin/categories'),
  },
];

export function AcknowledgmentNav({ className }: { className?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const isOffice = hasAckOfficeRole(userRoles);
  const current = pathname.replace(/\/+$/, '') || '/';

  const links = NAV_LINKS.filter((link) => !link.officeOnly || isOffice);
  if (links.length <= 1) return null;

  return (
    <nav className={cn('flex flex-wrap gap-2', className)} aria-label="К ознакомлению">
      {links.map((link) => {
        const isActive = link.match(current);

        return (
          <Button
            key={link.href}
            size="sm"
            variant="ghost"
            className={cn(NAV_LINK_CLASS, isActive && NAV_ACTIVE_CLASS)}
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
