'use client';

import React, { useMemo } from 'react';
import { usePathname } from 'next/navigation';
import { HeaderBranchesDropdown } from './HeaderBranchesDropdown';
import { useSidebar } from '@heroui-pro/react/sidebar';
import { BackLink } from '@/components/BackLink';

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
    <div className="sticky top-0 z-10 flex items-center gap-4 bg-sidebar/85 p-2 md:px-6 backdrop-blur-lg supports-[backdrop-filter]:bg-sidebar/70">
      {showBackLink && hasTitle ? (
        <BackLink href={backHref} title={backLinkTitle}/>
      ) : hasTitle ? (
        <span className="text-sidebar-foreground text-sm font-bold">{backLinkTitle.trim()}</span>
      ) : null}
      {showBranchesDropdown ? (
        <div className="ml-auto pointer-events-none opacity-45">
          <HeaderBranchesDropdown />
        </div>
      ) : null}
    </div>
  );
}
