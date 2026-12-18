'use client';

import { Chip } from '@heroui/react';
import { Sidebar, useSidebar } from '@heroui-pro/react';
import Link from 'next/link';
import { type MouseEvent, useCallback } from 'react';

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
  const { isMobile, setMobileOpen } = useSidebar();
  const pendingCount = useAppSelector((state) => state.acknowledgment.pendingCount);
  const newIncomingCount = useAppSelector((state) => state.documentsFlow.newIncomingCount);
  const purchaseDecisionCount = useAppSelector((state) => state.purchases.decisionQueue.length);
  const Icon = item.icon;
  const fullHref = basePath + item.href;
  const isCurrent =
    item.href === '/'
      ? pathname === fullHref || pathname === basePath || pathname === `${basePath}/`
      : pathname === fullHref || pathname.startsWith(`${fullHref}/`);

  const isItemDisabled = Boolean(item.disabled);
  const isAckItem = item.href === '/acknowledgment';
  const isIncomingItem = item.href === '/document-in';
  const isPurchaseItem = item.href === '/purchases';
  const liveCount = isAckItem
    ? pendingCount
    : isIncomingItem
      ? newIncomingCount
      : isPurchaseItem
        ? purchaseDecisionCount
        : 0;
  const shownBadge = liveCount > 0 ? badgeText(liveCount) : item.badge;

  const handleLinkClick = useCallback(
    (e: MouseEvent<HTMLAnchorElement>) => {
      if (isMobile && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
        setMobileOpen(false);
      }
    },
    [isMobile, setMobileOpen],
  );

  const itemContent = (
    <>
      <Sidebar.MenuIcon aria-hidden={Icon ? undefined : true}>
        {Icon ? <Icon className="size-4" /> : null}
      </Sidebar.MenuIcon>
      <Sidebar.MenuLabel>
        <span className="sidebar-menu-label-text">{item.label}</span>
      </Sidebar.MenuLabel>
      {shownBadge ? (
        <Sidebar.MenuChip>
          <Chip
            className={liveCount > 0 ? 'font-bold text-white' : undefined}
            color={liveCount > 0 ? 'danger' : 'success'}
            size="sm"
            variant={liveCount > 0 ? 'primary' : 'soft'}
          >
            {shownBadge}
          </Chip>
        </Sidebar.MenuChip>
      ) : null}
    </>
  );

  return (
    <Sidebar.MenuItem
      className={item.className}
      id={`${idPrefix}${item.href}`}
      isCurrent={isCurrent}
      isDisabled={isItemDisabled}
      textValue={item.label}
    >
      {isItemDisabled ? (
        itemContent
      ) : (
        <Sidebar.MenuItemContent className="p-0!">
          <Link
            className="flex min-h-9 w-full min-w-0 items-center gap-3 rounded-[inherit] px-2 py-1.5 text-inherit no-underline outline-none"
            href={fullHref}
            onClick={handleLinkClick}
          >
            {itemContent}
          </Link>
        </Sidebar.MenuItemContent>
      )}
    </Sidebar.MenuItem>
  );
}
