'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { Menu01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Button, Header as HeroHeader, Text } from '@heroui/react';
import { HeaderBranchesDropdown } from './HeaderBranchesDropdown';
import { useSidebar } from '@heroui-pro/react/sidebar';

interface HeaderDashboardProps {
  title: string;
}

export default function HeaderDashboard({ title }: HeaderDashboardProps) {
  const { toggleSidebar } = useSidebar();
  const pathname = usePathname();

  const showBranchesDropdown = pathname.startsWith('/analytics');

  return (
    <HeroHeader className="sticky top-0 z-10 flex items-center gap-4 border-b border-sidebar-border bg-sidebar/85 p-4 backdrop-blur-lg supports-[backdrop-filter]:bg-sidebar/70">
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
      <Text.Heading level={1} weight="bold" className="text-sm text-sidebar-foreground">
        {title}
      </Text.Heading>
      {showBranchesDropdown ? (
        <div className="ml-auto">
          <HeaderBranchesDropdown />
        </div>
      ) : null}
    </HeroHeader>
  );
}
