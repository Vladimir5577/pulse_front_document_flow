'use client';

import { Chip } from '@heroui/react';
import { Sidebar } from '@heroui-pro/react';
import { useState } from 'react';

import { useLocalStorage } from '@/hooks/useLocalStorage';
import { clearUser } from '@/redux/auth/authSlice';
import { logout as logoutThunk } from '@/redux/auth/authThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';

import type { NavItem } from '../NavItems';

interface DashboardSidebarItemProps {
  basePath: string;
  disableNavigation: boolean;
  idPrefix: string;
  item: NavItem;
  pathname: string;
}

export function DashboardSidebarItem({
  basePath,
  disableNavigation,
  idPrefix,
  item,
  pathname,
}: DashboardSidebarItemProps) {
  const dispatch = useAppDispatch();
  const refreshToken = useAppSelector((state) => state.auth.refreshToken);
  const unreadDocumentsCount = useAppSelector((state) => state.notifications.unreadDocumentsCount);
  const [, , removeToken] = useLocalStorage<string>('accessToken');
  const [, , removeRefreshToken] = useLocalStorage<string>('refreshToken');
  const [isLogoutLoading, setIsLogoutLoading] = useState(false);

  const Icon = item.icon;
  const fullHref = basePath + item.href;
  const isLogoutItem = item.href === '/logout';
  const isCurrent =
    item.href === '/'
      ? pathname === fullHref || pathname === basePath || pathname === `${basePath}/`
      : pathname === fullHref || pathname.startsWith(`${fullHref}/`);

  const handleLogout = async () => {
    setIsLogoutLoading(true);
    removeToken();
    removeRefreshToken();
    try {
      if (refreshToken) {
        await dispatch(logoutThunk(refreshToken));
      } else {
        await dispatch(clearUser());
      }
    } finally {
      setIsLogoutLoading(false);
    }
  };

  const isItemDisabled = Boolean(item.disabled);

  const badgeText =
    item.href === '/document-in' && unreadDocumentsCount > 0
      ? unreadDocumentsCount >= 100
        ? '99+'
        : String(unreadDocumentsCount)
      : (item.badge ?? null);

  return (
    <Sidebar.MenuItem
      className={item.className}
      href={
        disableNavigation || isLogoutItem || isItemDisabled ? undefined : fullHref
      }
      id={`${idPrefix}${item.href}`}
      isCurrent={isCurrent}
      isDisabled={isLogoutLoading || isItemDisabled}
      onAction={isLogoutItem ? () => void handleLogout() : undefined}
      textValue={item.label}
    >
      <Sidebar.MenuIcon aria-hidden={Icon ? undefined : true}>
        {Icon ? <Icon className="size-4" /> : null}
      </Sidebar.MenuIcon>
      <Sidebar.MenuLabel>
        <span className="sidebar-menu-label-text">{item.label}</span>
      </Sidebar.MenuLabel>
      {badgeText ? (
        <Sidebar.MenuChip>
          <Chip color="accent" size="sm" variant="primary">
            {badgeText}
          </Chip>
        </Sidebar.MenuChip>
      ) : null}
    </Sidebar.MenuItem>
  );
}
