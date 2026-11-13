'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { cn } from '@/lib/utils';

import type { WeighingNavItem } from './constants';

export function WeightingSubNav({
  ariaLabel,
  items,
}: {
  ariaLabel: string;
  items: readonly WeighingNavItem[];
}) {
  const pathname = usePathname();

  return (
    <nav aria-label={ariaLabel} className="flex items-center gap-1 overflow-x-auto pb-0.5">
      {items.map((item) => {
        const active = pathname === item.href;
        return (
          <Link
            key={item.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'shrink-0 rounded-lg px-2.5 py-1.5 text-sm font-medium whitespace-nowrap transition-colors',
              active
                ? 'bg-default text-foreground shadow-sm'
                : 'text-muted hover:bg-default/60 hover:text-foreground',
            )}
            href={item.href}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
