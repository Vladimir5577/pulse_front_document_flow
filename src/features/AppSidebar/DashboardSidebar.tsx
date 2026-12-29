'use client';

import { Sidebar, useSidebar } from '@heroui-pro/react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { AvatarWithNameLetters } from '@/components/AvatarWithNameLetters';
import { CreateProjectDialog } from '@/features/Projects/CreateProjectDialog';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { fetchAckPendingCount } from '@/redux/acknowledgment/acknowledgmentThunk';
import { fetchNewIncomingCount } from '@/redux/documentsFlow/documentsFlowThunk';
import { fetchPurchaseDecisionCount } from '@/redux/purchases/purchasesThunk';

import { FOOTER_ITEMS, NAV_GROUPS } from '../NavItems';
import { DashboardSidebarGroup } from './DashboardSidebarGroup';
import { DashboardSidebarGroupProjects } from './DashboardSidebarGroupProjects';
import { DashboardSidebarItem } from './DashboardSidebarItem';

const EMPTY_ROLES: string[] = [];

interface DashboardSidebarProps {
  pathname: string;
  basePath: string;
}

export function DashboardSidebar({
  basePath,
  pathname,
}: DashboardSidebarProps) {
  const dispatch = useAppDispatch();
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const { isMobile, setMobileOpen } = useSidebar();

  useEffect(() => {
    if (!accessToken) return;
    void dispatch(fetchAckPendingCount());
    void dispatch(fetchNewIncomingCount());
    void dispatch(fetchPurchaseDecisionCount());
  }, [accessToken, dispatch]);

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
  const userRoles = useAppSelector((state) => state.auth.user?.roles) ?? EMPTY_ROLES;
  const avatarUrl = useAppSelector((state) => state.auth.user?.avatarUrl);
  const displayName = useAppSelector((state) => state.auth.user?.respectname);
  const visibleGroups = NAV_GROUPS.filter(
    (group) => !group.requiredRoles || group.requiredRoles.some((role) => userRoles.includes(role)),
  );

  const myTasksHref = `${basePath}/tasks`;
  const isMyTasksCurrent =
    pathname === myTasksHref || pathname.startsWith(`${myTasksHref}/`);

  const handleMyTasksClick = useCallback(() => {
    if (isMobile) {
      setMobileOpen(false);
    }
  }, [isMobile, setMobileOpen]);

  return (
    <>
      <Sidebar.Header>
        <Link
          href={myTasksHref}
          className="group flex items-center gap-3 rounded-md px-1 py-1"
          aria-current={isMyTasksCurrent ? 'page' : undefined}
          aria-label="Поиск задач"
          onClick={handleMyTasksClick}
        >
          <AvatarWithNameLetters
            avatarUrl={avatarUrl}
            className="size-9 ring-0"
            name={displayName ?? 'Пользователь'}
            size="lg"
          />
          <div className="flex min-w-0 flex-col" data-sidebar="label">
            <span className="text-foreground text-sm font-medium leading-tight">
              {displayName}
            </span>
            <span className="text-foreground text-xs font-normal leading-tight group-hover:underline underline-offset-2">
              Поиск задач →
            </span>
          </div>
        </Link>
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
      <Sidebar.Footer
        onKeyDownCapture={(e) => {
          if (e.key.startsWith('Arrow')) e.stopPropagation();
        }}
      >
        <Sidebar.Menu aria-label="Account">
          {FOOTER_ITEMS.map((item) => (
            <DashboardSidebarItem
              key={item.href}
              basePath={basePath}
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
