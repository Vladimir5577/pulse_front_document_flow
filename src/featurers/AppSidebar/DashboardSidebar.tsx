'use client';

import { Avatar, Chip } from '@heroui/react';
import { Sidebar } from '@heroui-pro/react';
import { logout as logoutThunk } from '@/redux/auth/authThunk';
import { clearUser } from '@/redux/auth/authSlice';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { useMemo, useState } from 'react';
import { ListCheck } from '@gravity-ui/icons';

import type { KanbanProjectNavItem, User } from '@/types/global';

import { NavGroup, NavItem, FOOTER_ITEMS, NAV_GROUPS } from '../NavItems';

function buildProjectsNavGroup(projects: KanbanProjectNavItem[]): NavGroup {
  return {
    label: 'Проекты',
    items: projects.map((project) => ({
      href: '/projects/' + project.id,
      label: project.name,
      icon: ListCheck,
    })),
  };
}

function formatUserRole(user: User | null): string {
  let localizedRole = 'Пользователь';
  if (user?.roles?.[0] === 'ROLE_ADMIN') {
    localizedRole = 'Администратор';
  }
  return localizedRole;
}

interface DashboardSidebarProps {
  pathname: string;
  basePath: string;
  disableNavigation?: boolean;
}

export function DashboardSidebar({
  basePath,
  disableNavigation = false,
  pathname,
}: DashboardSidebarProps) {
  return (
    <>
      <Sidebar>
        <SidebarContents
          basePath={basePath}
          disableNavigation={disableNavigation}
          pathname={pathname}
        />
      </Sidebar>
      <Sidebar.Mobile>
        <SidebarContents
          basePath={basePath}
          disableNavigation={disableNavigation}
          idPrefix="mobile-"
          pathname={pathname}
        />
      </Sidebar.Mobile>
    </>
  );
}

interface SidebarContentsProps {
  basePath: string;
  disableNavigation: boolean;
  pathname: string;
  idPrefix?: string;
}

function SidebarContents({
  basePath,
  disableNavigation,
  idPrefix = '',
  pathname,
}: SidebarContentsProps) {
  const user = useAppSelector((state) => state.auth.user);
  const roleLabel = formatUserRole(user);
  const projectsGroup = user?.projects?.length ? buildProjectsNavGroup(user.projects) : null;

  return (
    <>
      <Sidebar.Header>
        <div className="flex items-center gap-3 px-1 py-1">
          <Avatar className="size-9">
            <Avatar.Image
              alt={user?.respectname}
              src="https://heroui-assets.nyc3.cdn.digitaloceanspaces.com/avatars/blue-light.jpg"
            />
            <Avatar.Fallback>KM</Avatar.Fallback>
          </Avatar>
          <div className="flex min-w-0 flex-col" data-sidebar="label">
            <span className="text-foreground text-sm font-medium leading-tight">{user?.respectname}</span>
            {roleLabel ? (
              <span className="text-muted text-xs font-medium leading-tight">{roleLabel}</span>
            ) : null}
          </div>
        </div>
      </Sidebar.Header>
      <Sidebar.Content>
        {projectsGroup ? (
          <SidebarNavGroup
            key="projects"
            basePath={basePath}
            disableNavigation={disableNavigation}
            group={projectsGroup}
            idPrefix={idPrefix}
            pathname={pathname}
          />
        ) : null}
        {NAV_GROUPS.map((group) => (
          <SidebarNavGroup
            key={group.label ?? 'main'}
            basePath={basePath}
            disableNavigation={disableNavigation}
            group={group}
            idPrefix={idPrefix}
            pathname={pathname}
          />
        ))}
      </Sidebar.Content>
      <Sidebar.Footer>
        <Sidebar.Menu aria-label="Account">
          {FOOTER_ITEMS.map((item) => (
            <SidebarNavItem
              key={item.href}
              basePath={basePath}
              disableNavigation={disableNavigation}
              idPrefix={idPrefix}
              item={item}
              pathname={pathname}
            />
          ))}
        </Sidebar.Menu>
      </Sidebar.Footer>
    </>
  );
}

interface SidebarNavGroupProps {
  basePath: string;
  disableNavigation: boolean;
  group: NavGroup;
  idPrefix: string;
  pathname: string;
}

function SidebarNavGroup({
  basePath,
  disableNavigation,
  group,
  idPrefix,
  pathname,
}: SidebarNavGroupProps) {
  const menuLabel = group.label ?? 'Основное меню';

  return (
    <Sidebar.Group>
      {group.label ? <Sidebar.GroupLabel>{group.label}</Sidebar.GroupLabel> : null}
      <Sidebar.Menu aria-label={menuLabel}>
        {group.items.map((item) => (
          <SidebarNavItem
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

interface SidebarNavItemProps {
  basePath: string;
  disableNavigation: boolean;
  idPrefix: string;
  item: NavItem;
  pathname: string;
}

function SidebarNavItem({
  basePath,
  disableNavigation,
  idPrefix,
  item,
  pathname,
}: SidebarNavItemProps) {
  const dispatch = useAppDispatch();
  const refreshToken = useAppSelector((state) => state.auth.refreshToken);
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

  return (
    <Sidebar.MenuItem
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
      <Sidebar.MenuLabel>{item.label}</Sidebar.MenuLabel>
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
