'use client';

import { Button } from '@heroui/react';
import { usePathname, useRouter } from 'next/navigation';

import { cn } from '@/lib/utils';
import { useAppSelector } from '@/redux/hooks';

import { INVENTORY_ADMIN_ROLES, INVENTORY_ROLES } from '../constants';

/** Как «Назад» на /vacancies/new. */
export const INVENTORY_NAV_LINK_CLASS =
  'rounded-xl bg-surface font-semibold text-accent backdrop-blur-md hover:bg-surface/90 hover:underline underline-offset-2';

/** Текущий раздел подчёркнут постоянно, а не только под курсором. */
const INVENTORY_NAV_ACTIVE_CLASS = 'bg-surface/90 underline decoration-2';

/**
 * Разделы инвентаризации. В сайдбаре их нет — вход только отсюда, поэтому строка
 * висит на каждом экране модуля: иначе с «Категорий» на «Документы» пришлось бы
 * возвращаться через корень.
 *
 * `roles: null` — пускать всех: свои вещи видит любой сотрудник, роль не нужна.
 */
const NAV_LINKS: ReadonlyArray<{
  href: string;
  label: string;
  roles: readonly string[] | null;
}> = [
  { href: '/inventory', label: 'Моё имущество', roles: null },
  { href: '/inventory/all', label: 'Имущество предприятия', roles: INVENTORY_ROLES },
  { href: '/inventory/upd', label: 'Документы (УПД)', roles: INVENTORY_ROLES },
  { href: '/inventory/nomenclature', label: 'Виды товара', roles: INVENTORY_ADMIN_ROLES },
  { href: '/inventory/categories', label: 'Категории имущества', roles: INVENTORY_ADMIN_ROLES },
  { href: '/inventory/access', label: 'Доступы', roles: INVENTORY_ROLES },
];

export function InventoryNav() {
  const router = useRouter();
  const pathname = usePathname();
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);

  // Хвостовой слэш убираем: '/inventory/upd/' и '/inventory/upd' — один раздел,
  // а сравнение строк этого не знает.
  const current = pathname.replace(/\/+$/, '') || '/';

  const links = NAV_LINKS.filter(
    (link) => link.roles === null || link.roles.some((role) => userRoles.includes(role)),
  );

  if (links.length === 0) return null;

  return (
    <nav className="mb-3 flex flex-wrap gap-1" aria-label="Инвентаризация">
      {links.map((link) => {
        const isActive = current === link.href;

        return (
          <Button
            key={link.href}
            size="sm"
            variant="ghost"
            className={cn(INVENTORY_NAV_LINK_CLASS, isActive && INVENTORY_NAV_ACTIVE_CLASS)}
            // Экран текущего раздела уже открыт: повторный переход сбросил бы
            // фильтры и прокрутку на ровном месте.
            isDisabled={isActive}
            aria-current={isActive ? 'page' : undefined}
            onPress={() => router.push(link.href)}
          >
            {link.label}
          </Button>
        );
      })}
    </nav>
  );
}
