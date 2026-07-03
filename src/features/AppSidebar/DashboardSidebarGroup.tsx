'use client';

import { Button, Tooltip } from '@heroui/react';
import { Sidebar, useSidebar } from '@heroui-pro/react';
import { CircleQuestion, Plus, ChevronDown } from '@gravity-ui/icons';
import { useRouter } from 'next/navigation';
import { useCallback } from 'react';

import { useAppSelector } from '@/redux/hooks';

import type { NavGroup } from '../NavItems';
import { DashboardSidebarItem } from './DashboardSidebarItem';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { useState, useEffect } from 'react';

interface DashboardSidebarGroupProps {
  basePath: string;
  disableNavigation: boolean;
  group: NavGroup;
  idPrefix: string;
  pathname: string;
}

export function DashboardSidebarGroup({
  basePath,
  disableNavigation,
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
  const headerHelpAction = group.headerHelpAction;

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
    if (disableNavigation || !headerAction) {
      return;
    }
    if (isMobile) {
      setMobileOpen(false);
    }
    router.push(basePath + headerAction.href);
  }, [basePath, disableNavigation, headerAction, isMobile, router, setMobileOpen]);

  const handleHeaderHelpAction = useCallback(() => {
    if (disableNavigation || !headerHelpAction) {
      return;
    }
    if (isMobile) {
      setMobileOpen(false);
    }
    router.push(basePath + headerHelpAction.href);
  }, [basePath, disableNavigation, headerHelpAction, isMobile, router, setMobileOpen]);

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
          <div className="flex shrink-0 items-center gap-1.5 text-default-500 transition-colors hover:text-default-900">
            <span className="font-medium">{group.label}</span>
            <ChevronDown
              className={`size-3.5 transition-transform duration-200 ${isExpanded ? '' : '-rotate-90'}`}
            />
          </div>
          {headerHelpAction ? (
            <div className="flex flex-1 justify-center">
              <Tooltip delay={200}>
                <Button
                  isIconOnly
                  aria-label={headerHelpAction.ariaLabel}
                  size="sm"
                  className="text-muted max-h-[25px] max-w-[25px]"
                  variant="ghost"
                  onPress={handleHeaderHelpAction}
                >
                  <CircleQuestion className="size-4" />
                </Button>
                <Tooltip.Content>{headerHelpAction.tooltip}</Tooltip.Content>
              </Tooltip>
            </div>
          ) : (
            <div className="flex-1" />
          )}
          {headerAction ? (
            <div className="shrink-0">
              <Tooltip delay={200}>
                <Button
                  isIconOnly
                  aria-label={headerAction.ariaLabel}
                  size="sm"
                  className="max-h-[25px] max-w-[25px]"
                  variant="ghost"
                  onPress={handleHeaderAction}
                >
                  <Plus className="size-4" />
                </Button>
                <Tooltip.Content>{headerAction.tooltip}</Tooltip.Content>
              </Tooltip>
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
                disableNavigation={disableNavigation}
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
