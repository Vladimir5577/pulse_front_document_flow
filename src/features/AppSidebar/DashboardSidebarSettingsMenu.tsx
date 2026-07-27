'use client';

import { Popover } from '@heroui/react';
import { Gear } from '@gravity-ui/icons';
import { useSidebar } from '@heroui-pro/react';
import Link from 'next/link';
import { useCallback, useState } from 'react';

import { cn } from '@/lib/utils';

import { SETTINGS_MENU_ITEMS } from '../NavItems';

interface DashboardSidebarSettingsMenuProps {
  basePath: string;
  pathname: string;
}

export function DashboardSidebarSettingsMenu({
  basePath,
  pathname,
}: DashboardSidebarSettingsMenuProps) {
  const { isMobile, setMobileOpen } = useSidebar();
  const [isOpen, setIsOpen] = useState(false);

  const accountHref = `${basePath}/account`;
  const isCurrent = pathname === accountHref || pathname.startsWith(`${accountHref}/`);

  const handleNavigate = useCallback(() => {
    setIsOpen(false);
    if (isMobile) {
      setMobileOpen(false);
    }
  }, [isMobile, setMobileOpen]);

  return (
    <Popover isOpen={isOpen} onOpenChange={setIsOpen}>
      <Popover.Trigger>
        <button
          type="button"
          aria-current={isCurrent ? 'page' : undefined}
          aria-label="Настройки"
          className={cn(
            'text-foreground flex w-full items-center gap-2 rounded-md px-2 py-2 text-sm outline-none',
            'hover:bg-default data-[pressed]:bg-default',
            isCurrent && 'bg-default font-medium',
          )}
        >
          <Gear className="size-4 shrink-0" aria-hidden />
          <span className="sidebar-menu-label-text truncate" data-sidebar="label">
            Настройки
          </span>
        </button>
      </Popover.Trigger>
      <Popover.Content className="min-w-[220px] p-1" placement="top start">
        <Popover.Dialog className="flex flex-col gap-0.5 p-1">
          {SETTINGS_MENU_ITEMS.map((item) => {
            const href = basePath + item.href;
            const active =
              item.href === '/account'
                ? pathname === accountHref
                : pathname === href || pathname.startsWith(`${href}/`);
            const Icon = item.icon;

            return (
              <Link
                key={item.id}
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex items-center gap-2 rounded-md px-3 py-2 text-sm outline-none',
                  active ? 'bg-default text-foreground font-medium' : 'text-foreground hover:bg-default',
                )}
                onClick={handleNavigate}
              >
                <Icon className="size-4 shrink-0" aria-hidden />
                {item.label}
              </Link>
            );
          })}
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
}
