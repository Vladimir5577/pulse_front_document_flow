'use client';

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarInset,
  SidebarProvider,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarMenuSub,
  SidebarMenuSubItem,
  SidebarMenuSubButton,
} from '@/ui-kit/sidebar';
import { Avatar, AvatarImage, AvatarBadge } from '@/ui-kit/avatar';
import { useSelector } from 'react-redux';
import { RootState } from '@/redux/store';
import React from 'react';
import { usePathname } from 'next/navigation';
import { HugeiconsIcon } from '@hugeicons/react';
import { Analytics02Icon, KanbanIcon } from '@hugeicons/core-free-icons';
import Link from 'next/link';
import styles from './index.module.scss';

export function AppSidebar({ children }: { children: React.ReactNode }) {
  const user = useSelector((state: RootState) => state.auth.user);
  const pathname = usePathname();

  return (
    <SidebarProvider>
      <Sidebar collapsible="icon" animated={false}>
        <SidebarHeader></SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarMenu>
              <SidebarMenuItem className={
                'truncate text-sm font-normal mb-[2px] ' +
                (pathname === '/account' ? styles.activeItem : '')
              }>
                <SidebarMenuButton
                  size="lg"
                  render={<Link prefetch={false} href="/account"/>}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3 group-data-[collapsible=icon]:hidden">
                    <Avatar size="xs">
                      <AvatarImage src="https://github.com/shadcn.png"/>
                      <AvatarBadge className="bg-green-600 dark:bg-green-800"/>
                    </Avatar>
                    <p className="truncate text-sm font-normal">
                      {'Мой профиль'}
                    </p>
                  </div>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem className={
                'truncate text-sm font-normal mb-[2px] ' +
                (pathname === '/projects-kanban' ? styles.activeItem : '')
              }>
                <SidebarMenuButton
                  className="truncate text-sm font-normal"
                  render={<Link prefetch={false} href="/projects-kanban"/>}
                >
                  <div className="pl-1">
                    <HugeiconsIcon icon={KanbanIcon} strokeWidth={2}/>
                  </div>
                  <div className="pl-2">Проекты</div>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem className={
                'truncate text-sm font-normal mb-[2px] ' +
                (pathname === '/analytics' ? styles.activeItem : '')
              }>
                <SidebarMenuButton
                  className="truncate text-sm font-normal"
                  render={<Link prefetch={false} href="/analytics"/>}
                >
                  <div className="pl-1">
                    <HugeiconsIcon icon={Analytics02Icon} strokeWidth={2}/>
                  </div>
                  <div className="pl-2">Аналитика финансов</div>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuSub>
                <SidebarMenuSubItem>
                  <SidebarMenuSubButton render={<Link prefetch={false} href="/analytics/leftovers"/>}>
                    Аналитика счетов
                  </SidebarMenuSubButton>
                </SidebarMenuSubItem>

                <SidebarMenuSubItem>
                  <SidebarMenuSubButton render={<Link prefetch={false} href="/analytics/debit"/>}>
                    Дебиторка
                  </SidebarMenuSubButton>
                </SidebarMenuSubItem>

                <SidebarMenuSubItem>
                  <SidebarMenuSubButton render={<Link prefetch={false} href="/analytics/credit"/>}>
                    Кредиторка
                  </SidebarMenuSubButton>
                </SidebarMenuSubItem>
              </SidebarMenuSub>
            </SidebarMenu>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter/>
      </Sidebar>
      <SidebarInset>
        {children}
      </SidebarInset>
    </SidebarProvider>
  );
}
