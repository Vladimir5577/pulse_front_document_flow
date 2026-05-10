'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowLeft01Icon, Menu01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Button, Header as HeroHeader } from '@heroui/react';
import { HeaderBranchesDropdown } from './HeaderBranchesDropdown';
import { useSidebar } from '@heroui-pro/react/sidebar';

interface HeaderDashboardProps {
  backLinkTitle: string;
}

export default function HeaderDashboard({ backLinkTitle }: HeaderDashboardProps) {
  const { toggleSidebar } = useSidebar();
  const pathname = usePathname();
  const hasTitle = Boolean(backLinkTitle.trim());

  const showBranchesDropdown = pathname.startsWith('/analytics');

  const { backHref, showBackLink } = useMemo(() => {
    const normalized = pathname.replace(/\/+$/, '') || '/';
    const segments = normalized === '/' ? [] : normalized.split('/').filter(Boolean);
    const parent =
      segments.length <= 1 ? '/' : '/' + segments.slice(0, -1).join('/');
    return {
      backHref: parent,
      showBackLink: segments.length >= 1,
    };
  }, [pathname]);

  return (
    <div className="sticky top-0 z-10 flex items-center gap-4 bg-sidebar/85 p-4 backdrop-blur-lg supports-[backdrop-filter]:bg-sidebar/70">
      <Button
        type="button"
        variant="ghost"
        isIconOnly
        size="sm"
        className="md:hidden min-w-[2.2rem] border border-sidebar-border text-sidebar-foreground"
        onPress={toggleSidebar}
        aria-label="Открыть боковое меню"
      >
        <HugeiconsIcon icon={Menu01Icon} size={18} strokeWidth={2} />
      </Button>
      {showBackLink && hasTitle ? (
        <Link
          href={backHref}
          prefetch={false}
          className="text-[var(--color-accent)] visited:text-[var(--color-accent)] flex min-w-0 max-w-fit items-center gap-2 rounded-md text-sm font-bold underline-offset-4 outline-none transition-opacity hover:underline hover:decoration-[color:var(--color-accent)] hover:opacity-90 focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar"
          aria-label="Назад"
        >
          <HugeiconsIcon
            icon={ArrowLeft01Icon}
            size={18}
            strokeWidth={2}
            className="text-[var(--color-accent)] shrink-0"
            aria-hidden
          />
          <span className="truncate">{backLinkTitle.trim()}</span>
        </Link>
      ) : hasTitle ? (
        <span className="text-sidebar-foreground text-sm font-bold">{backLinkTitle.trim()}</span>
      ) : null}
      {showBranchesDropdown ? (
        <div className="ml-auto">
          <HeaderBranchesDropdown />
        </div>
      ) : null}
    </div>
  );
}
