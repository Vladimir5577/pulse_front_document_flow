'use client';

import { Chip } from '@heroui/react';
import { Sidebar } from '@heroui-pro/react';

import type { NavItem } from '../NavItems';

interface DashboardSidebarItemProps {
  basePath: string;
  idPrefix: string;
  item: NavItem;
  pathname: string;
}

export function DashboardSidebarItem({
  basePath,
  idPrefix,
  item,
  pathname,
}: DashboardSidebarItemProps) {
  const Icon = item.icon;
  const fullHref = basePath + item.href;
  const isCurrent =
    item.href === '/'
      ? pathname === fullHref || pathname === basePath || pathname === `${basePath}/`
      : pathname === fullHref || (!item.exact && pathname.startsWith(`${fullHref}/`));

  const isItemDisabled = Boolean(item.disabled);

  return (
    <Sidebar.MenuItem
      className={item.className}
      href={isItemDisabled ? undefined : fullHref}
      id={`${idPrefix}${item.href}`}
      isCurrent={isCurrent}
      isDisabled={isItemDisabled}
      textValue={item.label}
    >
      <Sidebar.MenuIcon aria-hidden={Icon ? undefined : true}>
        {Icon ? <Icon className="size-4" /> : null}
      </Sidebar.MenuIcon>
      <Sidebar.MenuLabel>
        <span className="sidebar-menu-label-text">{item.label}</span>
      </Sidebar.MenuLabel>
      {item.badge ? (
        <Sidebar.MenuChip>
          <Chip color="success" size="sm" variant="soft">
            {item.badge}
          </Chip>
        </Sidebar.MenuChip>
      ) : null}
    </Sidebar.MenuItem>
  );
}
