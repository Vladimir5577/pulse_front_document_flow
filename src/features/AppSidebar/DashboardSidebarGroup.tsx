'use client';

import { Button, Tooltip } from '@heroui/react';
import { Sidebar, useSidebar } from '@heroui-pro/react';
import { Plus } from '@gravity-ui/icons';
import { useRouter } from 'next/navigation';
import { useCallback } from 'react';

import { useAppSelector } from '@/redux/hooks';

import type { NavGroup } from '../NavItems';
import { DashboardSidebarItem } from './DashboardSidebarItem';

interface DashboardSidebarGroupProps {
  basePath: string;
  disableNavigation: boolean;
  group: NavGroup;
  idPrefix: string;
  pathname: string;
}

export function DashboardSidebarGroup({
  basePath,
  disableNavigation,
  group,
  idPrefix,
  pathname,
}: DashboardSidebarGroupProps) {
  const router = useRouter();
  const { isMobile, setMobileOpen } = useSidebar();
  const menuLabel = group.label ?? 'Основное меню';
  const userRoles = useAppSelector((state) => state.auth.user?.roles) ?? [];
  const visibleItems = group.items.filter(
    (item) => !item.requiredRoles || item.requiredRoles.some((role) => userRoles.includes(role)),
  );
  const headerAction = group.headerAction;

  const handleHeaderAction = useCallback(() => {
    if (disableNavigation || !headerAction) {
      return;
    }
    if (isMobile) {
      setMobileOpen(false);
    }
    router.push(basePath + headerAction.href);
  }, [basePath, disableNavigation, headerAction, isMobile, router, setMobileOpen]);

  return (
    <Sidebar.Group>
      {group.label ? (
        <Sidebar.GroupLabel
          className={headerAction ? 'flex items-center justify-between pr-1' : undefined}
        >
          <span>{group.label}</span>
          {headerAction ? (
            <Tooltip delay={200}>
              <Button
                isIconOnly
                aria-label={headerAction.ariaLabel}
                size="sm"
                className="max-h-[25px] max-w-[25px]"
                variant="ghost"
                onPress={handleHeaderAction}
              >
                <Plus className="size-4" />
              </Button>
              <Tooltip.Content>{headerAction.tooltip}</Tooltip.Content>
            </Tooltip>
          ) : null}
        </Sidebar.GroupLabel>
      ) : null}
      <Sidebar.Menu aria-label={menuLabel}>
        {visibleItems.map((item) => (
          <DashboardSidebarItem
            key={item.href}
            basePath={basePath}
            disableNavigation={disableNavigation}
            idPrefix={idPrefix}
            item={item}
            pathname={pathname}
          />
        ))}
      </Sidebar.Menu>
    </Sidebar.Group>
  );
}
