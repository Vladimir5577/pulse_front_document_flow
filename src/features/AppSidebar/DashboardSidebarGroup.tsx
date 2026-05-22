'use client';

import { Sidebar } from '@heroui-pro/react';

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

  return (
    <Sidebar.Group>
      {group.label ? <Sidebar.GroupLabel>{group.label}</Sidebar.GroupLabel> : null}
      <Sidebar.Menu aria-label={menuLabel}>
        {group.items.map((item) => (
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
