'use client';

import { Sidebar } from '@heroui-pro/react';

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
  const menuLabel = group.label ?? 'Основное меню';
  const userRoles = useAppSelector((state) => state.auth.user?.roles) ?? [];
  const visibleItems = group.items.filter(
    (item) => !item.requiredRoles || item.requiredRoles.some((role) => userRoles.includes(role)),
  );

  return (
    <Sidebar.Group>
      {group.label ? <Sidebar.GroupLabel>{group.label}</Sidebar.GroupLabel> : null}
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
