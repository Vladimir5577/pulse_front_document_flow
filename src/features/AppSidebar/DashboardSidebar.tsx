'use client';

import { Sidebar, useSidebar } from '@heroui-pro/react';
import { useCallback, useState } from 'react';
import { AvatarWithNameLetters } from '@/components/AvatarWithNameLetters';
import { CreateProjectDialog } from '@/features/Projects/CreateProjectDialog';
import { useAppSelector } from '@/redux/hooks';

import type { User } from '@/types/global';

import { FOOTER_ITEMS, NAV_GROUPS } from '../NavItems';
import { DashboardSidebarGroup } from './DashboardSidebarGroup';
import { DashboardSidebarGroupProjects } from './DashboardSidebarGroupProjects';
import { DashboardSidebarItem } from './DashboardSidebarItem';

const EMPTY_ROLES: string[] = [];

function formatUserRole(user: User | null): string {
  let localizedRole = 'Пользователь';
  if (user?.roles?.includes('ROLE_ANALYTIC')) {
    localizedRole = 'Аналитик';
  }
  if (user?.roles?.includes('ROLE_ADMIN')) {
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
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const { isMobile, setMobileOpen } = useSidebar();

  const handleCreateProject = useCallback(() => {
    if (isMobile) {
      setMobileOpen(false);
    }
    setIsCreateDialogOpen(true);
  }, [isMobile, setMobileOpen]);

  return (
    <>
      <Sidebar className="glass-panel bg-background">
        <SidebarContents
          basePath={basePath}
          disableNavigation={disableNavigation}
          onCreateProject={handleCreateProject}
          pathname={pathname}
        />
      </Sidebar>
      <Sidebar.Mobile>
        <SidebarContents
          basePath={basePath}
          disableNavigation={disableNavigation}
          idPrefix="mobile-"
          onCreateProject={handleCreateProject}
          pathname={pathname}
        />
      </Sidebar.Mobile>

      <CreateProjectDialog isOpen={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen} />
    </>
  );
}

interface SidebarContentsProps {
  basePath: string;
  disableNavigation: boolean;
  onCreateProject: () => void;
  pathname: string;
  idPrefix?: string;
}

function SidebarContents({
  basePath,
  disableNavigation,
  idPrefix = '',
  onCreateProject,
  pathname,
}: SidebarContentsProps) {
  const user = useAppSelector((state) => state.auth.user);
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const roleLabel = formatUserRole(user);
  const userRoles = user?.roles ?? EMPTY_ROLES;
  const visibleGroups = NAV_GROUPS.filter(
    (group) => !group.requiredRoles || group.requiredRoles.some((role) => userRoles.includes(role)),
  );

  return (
    <>
      <Sidebar.Header>
        <div className="flex items-center gap-3 px-1 py-1">
          <AvatarWithNameLetters
            accessToken={accessToken}
            avatarUrl={user?.avatarUrl}
            className="size-9 ring-0"
            name={user?.respectname ?? 'Пользователь'}
            size="lg"
          />
          <div className="flex min-w-0 flex-col" data-sidebar="label">
            <span className="text-foreground text-sm font-medium leading-tight">{user?.respectname}</span>
            {/*{roleLabel ? (*/}
            {/*  <span className="text-muted text-xs font-medium leading-tight">{roleLabel}</span>*/}
            {/*) : null}*/}
          </div>
        </div>
      </Sidebar.Header>
      <Sidebar.Content>
        <DashboardSidebarGroupProjects
          basePath={basePath}
          disableNavigation={disableNavigation}
          idPrefix={idPrefix}
          onCreateProject={onCreateProject}
          pathname={pathname}
        />
        {visibleGroups.map((group) => (
          <DashboardSidebarGroup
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
      </Sidebar.Footer>
    </>
  );
}
