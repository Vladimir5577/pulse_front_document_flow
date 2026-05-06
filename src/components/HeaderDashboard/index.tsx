'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { Menu01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { HeaderBranchesDropdown } from './HeaderBranchesDropdown';
import { useSidebar } from '@/ui-kit/sidebar';

interface HeaderDashboardProps {
  title: string;
}

export default function HeaderDashboard({ title }: HeaderDashboardProps) {
  const { toggleSidebar } = useSidebar();
  const pathname = usePathname();

  const showBranchesDropdown = pathname.startsWith('/analytics');

  return (
    <div className="sticky top-0 z-10 p-4 backdrop-blur-lg bg-sidebar border-b border-sidebar-border flex items-center gap-4">
      <button
        type="button"
        aria-label="Open sidebar menu"
        className="md:hidden min-w-[2.2rem] inline-flex h-8 w-8 items-center justify-center rounded-md border border-sidebar-border text-sidebar-foreground"
        onClick={toggleSidebar}
      >
        <span className="sr-only">Menu</span>
        <HugeiconsIcon icon={Menu01Icon} size={18} strokeWidth={2} />
      </button>
      <h1 className="text-sm font-bold text-sidebar-foreground">{title}</h1>
      {showBranchesDropdown && (
        <div className="ml-auto">
          <HeaderBranchesDropdown />
        </div>
      )}
    </div>
  );
}
