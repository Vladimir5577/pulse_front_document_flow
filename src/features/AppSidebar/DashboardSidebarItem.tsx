'use client';

import { Chip } from '@heroui/react';
import { Sidebar } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';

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
  const router = useRouter();
  const pendingCount = useAppSelector((state) => state.acknowledgment.pendingCount);
  const purchaseDecisionCount = useAppSelector((state) => state.purchases.decisionQueue.length);
  const Icon = item.icon;
  const fullHref = basePath + item.href;
  const isCurrent =
    item.href === '/'
      ? pathname === fullHref || pathname === basePath || pathname === `${basePath}/`
      : pathname === fullHref || pathname.startsWith(`${fullHref}/`);

  const isItemDisabled = Boolean(item.disabled);
  const isAckItem = item.href === '/acknowledgment';
  const isPurchaseItem = item.href === '/purchases';
  const liveCount = isAckItem ? pendingCount : isPurchaseItem ? purchaseDecisionCount : 0;
  const shownBadge = liveCount > 0 ? badgeText(liveCount) : item.badge;
  // Пункты ведут через router.push (navigate у AppLayout), а не <Link>: чанк страницы
  // сам не предзагружается. Грузим его по наведению, до клика.
  const prefetch = isItemDisabled || isCurrent ? undefined : () => router.prefetch(fullHref);

  return (
    <Sidebar.MenuItem
      className={item.className}
      href={isItemDisabled ? undefined : fullHref}
      id={`${idPrefix}${item.href}`}
      isCurrent={isCurrent}
      isDisabled={isItemDisabled}
      textValue={item.label}
      onHoverStart={prefetch}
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
            color={liveCount > 0 ? 'danger' : 'success'}
            size="sm"
            variant={liveCount > 0 ? 'primary' : 'soft'}
            className={liveCount > 0 ? 'font-bold text-white' : undefined}
          >
            {shownBadge}
          </Chip>
        </Sidebar.MenuChip>
      ) : null}
    </Sidebar.MenuItem>
  );
}
