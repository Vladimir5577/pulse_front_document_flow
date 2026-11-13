'use client';

import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

import { WeightingSectionNav } from './WeightingSectionNav';

interface WeightingPageProps {
  title: string;
  description?: string;
  eyebrow?: string;
  icon?: ReactNode;
  actions?: ReactNode;
  subnav?: ReactNode;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
}

/** Общая поверхность и шапка страницы направления «Весовая». */
export function WeightingPage({
  title,
  description,
  eyebrow,
  icon,
  actions,
  subnav,
  children,
  className,
  contentClassName,
}: WeightingPageProps) {
  return (
    <main
      className={cn(
        'mx-auto flex w-full max-w-[1560px] flex-col gap-3 px-2 py-2 md:px-6 md:py-4',
        'min-h-[calc(100dvh-3rem)]',
        className,
      )}
    >
      <WeightingSectionNav />

      <div className="border-separator/60 bg-surface/95 relative flex flex-1 flex-col overflow-hidden rounded-2xl border shadow-sm backdrop-blur-sm">
        <div
          aria-hidden
          className="from-accent/12 pointer-events-none absolute inset-x-0 top-0 h-36 bg-gradient-to-r via-transparent to-transparent"
        />

        <header className="border-separator/50 relative flex flex-wrap items-start justify-between gap-3 border-b px-4 py-4 md:px-6">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            {icon ? (
              <div className="bg-accent/10 text-accent ring-accent/15 grid size-11 shrink-0 place-items-center rounded-2xl ring-1">
                {icon}
              </div>
            ) : null}
            <div className="min-w-0">
              {eyebrow ? (
                <p className="text-muted text-[10px] font-medium tracking-[0.14em] uppercase">
                  {eyebrow}
                </p>
              ) : null}
              <h1 className="truncate text-xl font-semibold tracking-tight md:text-2xl">
                {title}
              </h1>
              {description ? (
                <p className="text-muted mt-1 max-w-3xl text-sm text-pretty">{description}</p>
              ) : null}
            </div>
          </div>

          {actions ? (
            <div className="flex w-full shrink-0 flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
              {actions}
            </div>
          ) : null}
        </header>

        {subnav ? (
          <div className="border-separator/50 relative border-b px-4 py-2 md:px-6">{subnav}</div>
        ) : null}

        <div
          className={cn(
            'relative flex min-w-0 flex-1 flex-col gap-4 p-3 md:p-5',
            contentClassName,
          )}
        >
          {children}
        </div>
      </div>
    </main>
  );
}
