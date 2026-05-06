'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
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
    <div
      className="sticky top-0 z-10 p-4 backdrop-blur-lg bg-sidebar border-b border-sidebar-border flex items-center justify-between cursor-pointer"
      onClick={toggleSidebar}
    >
      <h1 className="text-sm font-bold text-sidebar-foreground">{title}</h1>
      {showBranchesDropdown && (
        <div className="ml-auto" onClick={(e) => e.stopPropagation()}>
          <HeaderBranchesDropdown />
        </div>
      )}
    </div>
  );
}
