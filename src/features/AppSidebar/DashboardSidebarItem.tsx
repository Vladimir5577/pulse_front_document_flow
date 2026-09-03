'use client';

import { Chip } from '@heroui/react';
import { Sidebar } from '@heroui-pro/react';

import { useAppSelector } from '@/redux/hooks';

import type { NavItem } from '../NavItems';

interface DashboardSidebarItemProps {
  basePath: string;
  idPrefix: string;
  item: NavItem;
  pathname: string;
}

function badgeText(count: number): string {
  return count >= 100 ? '99+' : String(count);
}

export function DashboardSidebarItem({
  basePath,
  idPrefix,
  item,
  pathname,
}: DashboardSidebarItemProps) {
  const pendingCount = useAppSelector((state) => state.acknowledgment.pendingCount);
  const Icon = item.icon;
  const fullHref = basePath + item.href;
  const isCurrent =
    item.href === '/'
      ? pathname === fullHref || pathname === basePath || pathname === `${basePath}/`
      : pathname === fullHref || pathname.startsWith(`${fullHref}/`);

  const isItemDisabled = Boolean(item.disabled);
  const isAckItem = item.href === '/acknowledgment';
  const shownBadge = isAckItem && pendingCount > 0 ? badgeText(pendingCount) : item.badge;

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
      {shownBadge ? (
        <Sidebar.MenuChip>
          <Chip
            color={isAckItem ? 'warning' : 'success'}
            size="sm"
            variant={isAckItem ? 'primary' : 'soft'}
            className={isAckItem ? 'font-bold text-white' : undefined}
          >
            {shownBadge}
          </Chip>
        </Sidebar.MenuChip>
      ) : null}
    </Sidebar.MenuItem>
  );
}
