'use client';

import { Button, Dropdown, Label, Tooltip } from '@heroui/react';
import { Sidebar, useSidebar } from '@heroui-pro/react';
import { Plus, ChevronDown, EllipsisVertical } from '@gravity-ui/icons';
import { useRouter } from 'next/navigation';
import { useCallback } from 'react';

import { cn } from '@/lib/utils';
import { useAppSelector } from '@/redux/hooks';

import type { NavGroup } from '../NavItems';
import { DashboardSidebarItem } from './DashboardSidebarItem';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { useState, useEffect } from 'react';

interface DashboardSidebarGroupProps {
  basePath: string;
  group: NavGroup;
  idPrefix: string;
  pathname: string;
}

export function DashboardSidebarGroup({
  basePath,
  group,
  idPrefix,
  pathname,
}: DashboardSidebarGroupProps) {
  const router = useRouter();
  const { isMobile, setMobileOpen } = useSidebar();
  const menuLabel = group.label ?? 'Основное меню';
  const userRoles = useAppSelector((state) => state.auth.user?.roles) ?? [];
  const visibleItems = group.items.filter(
    (item) => !item.requiredRoles || item.requiredRoles.some((role) => userRoles.includes(role)),
  );
  const headerAction = group.headerAction;
  const headerMenu = group.headerMenu;
  const canShowHeaderMenu =
    Boolean(headerMenu) &&
    (!headerMenu?.requiredRoles ||
      headerMenu.requiredRoles.some((role) => userRoles.includes(role)));
  const visibleHeaderMenuItems = canShowHeaderMenu
    ? (headerMenu?.items.filter(
      (item) => !item.requiredRoles || item.requiredRoles.some((role) => userRoles.includes(role)),
    ) ?? [])
    : [];
  const isHeaderMenuActive = visibleHeaderMenuItems.some((item) => {
    const fullHref = basePath + item.href;
    return pathname === fullHref || pathname.startsWith(`${fullHref}/`);
  });

  const [isExpanded, setIsExpanded] = useState(true);
  const [isMounted, setIsMounted] = useState(false);
  const [getSidebar, setSidebar] = useLocalStorage<Record<string, boolean>>('sidebar');
  const key = group.id ? `is${group.id.charAt(0).toUpperCase()}${group.id.slice(1)}Collapsed` : null;

  useEffect(() => {
    if (key) {
      const state = getSidebar() || {};
      if (typeof state[key] === 'boolean') {
        setIsExpanded(!state[key]);
      }
    }
    setIsMounted(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const toggleGroup = useCallback((e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('button')) {
      return;
    }
    
    setIsExpanded((prev) => {
      const nextExpanded = !prev;
      if (key) {
        const state = getSidebar() || {};
        setSidebar({ ...state, [key]: !nextExpanded });
      }
      return nextExpanded;
    });
  }, [key, getSidebar, setSidebar]);

  const handleHeaderAction = useCallback(() => {
    if (!headerAction) {
      return;
    }
    if (isMobile) {
      setMobileOpen(false);
    }
    router.push(basePath + headerAction.href);
  }, [basePath, headerAction, isMobile, router, setMobileOpen]);

  const handleHeaderMenuAction = useCallback(
    (href: string) => {
      if (isMobile) {
        setMobileOpen(false);
      }
      router.push(basePath + href);
    },
    [basePath, isMobile, router, setMobileOpen],
  );

  if (!isMounted) {
    return null;
  }

  return (
    <Sidebar.Group>
      {group.label ? (
        <Sidebar.GroupLabel
          className="flex items-center pr-1 cursor-pointer select-none group/label"
          onClick={toggleGroup}
        >
          <div className="sidebar-group-heading flex shrink-0 items-center gap-1.5">
            <span>{group.label}</span>
            <ChevronDown
              className={`size-3.5 transition-transform duration-200 ${isExpanded ? '' : '-rotate-90'}`}
            />
          </div>
          <div className="flex-1" />
          {headerAction ? (
            <div className="shrink-0">
              <Tooltip delay={200}>
                <Button
                  id={group.id === 'documents' ? 'tour-create-sidebar-btn' : undefined}
                  isIconOnly
                  aria-label={headerAction.ariaLabel}
                  size="sm"
                  className="sidebar-group-heading__action max-h-[25px] max-w-[25px]"
                  variant="ghost"
                  onPress={handleHeaderAction}
                >
                  <Plus className="size-4" />
                </Button>
                <Tooltip.Content>{headerAction.tooltip}</Tooltip.Content>
              </Tooltip>
            </div>
          ) : null}
          {headerMenu && visibleHeaderMenuItems.length > 0 ? (
            <div
              className="shrink-0"
              onClick={(event) => event.stopPropagation()}
            >
              <Dropdown>
                <Tooltip delay={200}>
                  <Button
                    isIconOnly
                    aria-label={headerMenu.ariaLabel}
                    className={cn(
                      'sidebar-group-heading__action max-h-[25px] max-w-[25px]',
                      isHeaderMenuActive && 'bg-accent-soft !text-accent',
                    )}
                    size="sm"
                    variant="ghost"
                  >
                    <EllipsisVertical className="size-4" />
                  </Button>
                  <Tooltip.Content>{headerMenu.tooltip}</Tooltip.Content>
                </Tooltip>
                <Dropdown.Popover className="min-w-[210px]" placement="bottom end">
                  <Dropdown.Menu
                    aria-label={headerMenu.ariaLabel}
                    onAction={(key) => handleHeaderMenuAction(String(key))}
                  >
                    {visibleHeaderMenuItems.map((menuItem) => {
                      const Icon = menuItem.icon;
                      const fullHref = basePath + menuItem.href;
                      const isActive =
                        pathname === fullHref || pathname.startsWith(`${fullHref}/`);

                      return (
                        <Dropdown.Item
                          key={menuItem.href}
                          id={menuItem.href}
                          textValue={menuItem.label}
                          className={isActive ? 'text-accent font-medium' : undefined}
                        >
                          {Icon ? <Icon className="size-4 shrink-0" /> : null}
                          <Label>{menuItem.label}</Label>
                        </Dropdown.Item>
                      );
                    })}
                  </Dropdown.Menu>
                </Dropdown.Popover>
              </Dropdown>
            </div>
          ) : null}
        </Sidebar.GroupLabel>
      ) : null}
      <div 
        className="grid transition-[grid-template-rows] duration-200 ease-in-out" 
        style={{ gridTemplateRows: isExpanded ? '1fr' : '0fr' }}
      >
        <div className="overflow-hidden">
          <Sidebar.Menu aria-label={menuLabel}>
            {visibleItems.map((item) => (
              <DashboardSidebarItem
                key={item.href}
                basePath={basePath}
                idPrefix={idPrefix}
                item={item}
                pathname={pathname}
              />
            ))}
          </Sidebar.Menu>
        </div>
      </div>
    </Sidebar.Group>
  );
}
