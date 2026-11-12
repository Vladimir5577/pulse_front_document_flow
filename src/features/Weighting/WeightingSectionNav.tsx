'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { cn } from '@/lib/utils';

import { WEIGHING_SECTIONS } from './constants';

function isSectionActive(pathname: string, href: string, exact?: boolean): boolean {
  if (exact) {
    return pathname === href;
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function WeightingSectionNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Разделы весовой" className="-mx-1 overflow-x-auto pb-1">
      <div className="flex min-w-max items-center gap-1 px-1">
        {WEIGHING_SECTIONS.map((section) => {
          const active = isSectionActive(pathname, section.href, section.exact);

          return (
            <Link
              key={section.href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'rounded-lg px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors',
                active
                  ? 'bg-accent text-accent-foreground'
                  : 'text-muted hover:bg-default hover:text-foreground',
              )}
              href={section.href}
            >
              {section.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
