'use client';

import { Sidebar, useSidebar } from '@heroui-pro/react';
import Link from 'next/link';
import { useCallback, useState } from 'react';
import { AvatarWithNameLetters } from '@/components/AvatarWithNameLetters';
import { CreateProjectDialog } from '@/features/Projects/CreateProjectDialog';
import { useAppSelector } from '@/redux/hooks';

import { NAV_GROUPS } from '../NavItems';
import { DashboardSidebarGroup } from './DashboardSidebarGroup';
import { DashboardSidebarGroupProjects } from './DashboardSidebarGroupProjects';
import { DashboardSidebarSettingsMenu } from './DashboardSidebarSettingsMenu';

const EMPTY_ROLES: string[] = [];

interface DashboardSidebarProps {
  pathname: string;
  basePath: string;
}

export function DashboardSidebar({
  basePath,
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
          onCreateProject={handleCreateProject}
          pathname={pathname}
        />
      </Sidebar>
      <Sidebar.Mobile>
        <SidebarContents
          basePath={basePath}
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
  onCreateProject: () => void;
  pathname: string;
  idPrefix?: string;
}

function SidebarContents({
  basePath,
  idPrefix = '',
  onCreateProject,
  pathname,
}: SidebarContentsProps) {
  const { isMobile, setMobileOpen } = useSidebar();
  const user = useAppSelector((state) => state.auth.user);
  const userRoles = user?.roles ?? EMPTY_ROLES;
  const visibleGroups = NAV_GROUPS.filter(
    (group) => !group.requiredRoles || group.requiredRoles.some((role) => userRoles.includes(role)),
  );

  const myTasksHref = `${basePath}/my`;
  const profileHref = `${basePath}/account/profile`;
  const isMyTasksCurrent =
    pathname === myTasksHref || pathname.startsWith(`${myTasksHref}/`);

  const handleSidebarNavClick = useCallback(() => {
    if (isMobile) {
      setMobileOpen(false);
    }
  }, [isMobile, setMobileOpen]);

  return (
    <>
      <Sidebar.Header>
        <div className="flex items-center gap-3 rounded-md px-1 py-1">
          <Link
            href={profileHref}
            className="shrink-0 rounded-full outline-none hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            aria-label="Редактировать профиль"
            onClick={handleSidebarNavClick}
          >
            <AvatarWithNameLetters
              avatarUrl={user?.avatarUrl}
              className="size-9 ring-0"
              name={user?.respectname ?? 'Пользователь'}
              size="lg"
            />
          </Link>
          <Link
            href={myTasksHref}
            className="group flex min-w-0 flex-1 flex-col"
            aria-current={isMyTasksCurrent ? 'page' : undefined}
            aria-label="Мои задачи"
            onClick={handleSidebarNavClick}
          >
            <span className="text-foreground text-sm font-medium leading-tight" data-sidebar="label">
              {user?.respectname}
            </span>
            <span className="text-foreground text-xs font-normal leading-tight group-hover:underline underline-offset-2">
              Мои задачи →
            </span>
          </Link>
        </div>
      </Sidebar.Header>
      <Sidebar.Content>
        <DashboardSidebarGroupProjects
          basePath={basePath}
          idPrefix={idPrefix}
          onCreateProject={onCreateProject}
          pathname={pathname}
        />
        {visibleGroups.map((group) => (
          <DashboardSidebarGroup
            key={group.label ?? 'main'}
            basePath={basePath}
            group={group}
            idPrefix={idPrefix}
            pathname={pathname}
          />
        ))}
      </Sidebar.Content>
      <Sidebar.Footer>
        <DashboardSidebarSettingsMenu basePath={basePath} pathname={pathname} />
      </Sidebar.Footer>
    </>
  );
}
