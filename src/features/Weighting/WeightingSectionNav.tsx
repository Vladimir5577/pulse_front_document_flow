'use client';

import {
  ChartColumn,
  Database,
  Gear,
  ListCheck,
  ScalesBalanced,
  Terminal,
} from '@gravity-ui/icons';
import { Chip } from '@heroui/react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { cn } from '@/lib/utils';

import { WEIGHING_PRIMARY_SECTIONS, type WeighingNavItem } from './constants';

const PRIMARY_ICONS = {
  '/weighing/overview': ScalesBalanced,
  '/weighing/operator': Terminal,
  '/weighing/journal': ListCheck,
  '/weighing/reports': ChartColumn,
  '/weighing/dictionaries': Database,
  '/weighing/settings': Gear,
} as const;

function isItemActive(pathname: string, item: WeighingNavItem): boolean {
  const paths = item.match ?? [item.href];
  return paths.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

export function WeightingSectionNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Разделы весовой"
      className="sticky top-0 z-30 -mx-2 px-2 pt-1 pb-1 md:-mx-6 md:px-6"
    >
      <div className="border-separator/60 bg-surface/95 flex items-center gap-1 overflow-x-auto rounded-2xl border p-1.5 shadow-sm backdrop-blur-md">
        <Link
          className="group hover:bg-default/70 flex shrink-0 items-center gap-2 rounded-xl px-2.5 py-2 transition-colors"
          href="/weighing/overview"
        >
          <span className="bg-accent/10 text-accent ring-accent/15 grid size-8 place-items-center rounded-xl ring-1">
            <ScalesBalanced className="size-4" />
          </span>
          <span className="min-w-0">
            <span className="block text-sm leading-none font-semibold tracking-tight">
              Весовая
            </span>
            <span className="text-muted mt-1 hidden text-[10px] leading-none sm:block">
              пилотный контур
            </span>
          </span>
        </Link>

        <span aria-hidden className="bg-separator/70 mx-0.5 h-8 w-px shrink-0" />

        <div className="flex min-w-max items-center gap-0.5">
          {WEIGHING_PRIMARY_SECTIONS.map((item) => {
            const Icon = PRIMARY_ICONS[item.href as keyof typeof PRIMARY_ICONS] ?? ScalesBalanced;
            const active = isItemActive(pathname, item);

            return (
              <Link
                key={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'inline-flex shrink-0 items-center gap-1.5 rounded-xl px-2.5 py-2 text-sm font-medium transition-colors',
                  active
                    ? 'bg-accent text-accent-foreground shadow-sm'
                    : 'text-muted hover:bg-default/70 hover:text-foreground',
                )}
                href={item.href}
              >
                <Icon className="size-4" />
                <span className="whitespace-nowrap">{item.label}</span>
              </Link>
            );
          })}
        </div>

        <div className="ml-auto hidden shrink-0 items-center gap-2 pl-2 lg:flex">
          <Chip color="success" size="sm" variant="soft">
            <span aria-hidden className="bg-success size-1.5 rounded-full" />
            pilot
          </Chip>
        </div>
      </div>
    </nav>
  );
}
