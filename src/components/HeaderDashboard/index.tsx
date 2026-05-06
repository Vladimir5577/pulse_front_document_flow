'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { HeaderBranchesDropdown } from './HeaderBranchesDropdown';

interface HeaderDashboardProps {
  title: string;
}

export default function HeaderDashboard({ title }: HeaderDashboardProps) {
  const pathname = usePathname();
  return (
    <div className="sticky top-0 z-10 p-4 backdrop-blur-lg bg-sidebar border-b border-sidebar-border flex items-center justify-between">
      <h1 className="text-sm font-bold text-sidebar-foreground">{title}</h1>
      <div className="ml-auto">
        {pathname.startsWith('/analytics') &&
          <HeaderBranchesDropdown />
        }
      </div>
    </div>
  );
}
