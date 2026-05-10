import type { ComponentType } from 'react';

import {
  ArrowRightFromSquare,
  ChartColumn,
  CircleQuestion,
  Gear,
  House,
  ListCheck,
  Receipt,
} from '@gravity-ui/icons';

export type NavItem = {
  readonly href: string;
  readonly label: string;
  readonly icon: ComponentType<{className?: string}>;
  readonly badge?: string;
};

export const NAV_ITEMS: readonly NavItem[] = [
  { href: '/projects-kanban-heroui', icon: ListCheck, label: 'Проекты' },
  { href: '/analytics', icon: ChartColumn, label: 'Аналитика' },
  { href: '/analytics/leftovers', icon: ChartColumn, label: 'Аналитика счетов' },
  { href: '/analytics/credit', icon: ChartColumn, label: 'Кредиторка' },
  { href: '/analytics/debit', icon: ChartColumn, label: 'Дебиторка' },
  { href: '/analytics/taxload', icon: ChartColumn, label: 'Налоговая нагрузка' },
  { href: '/account', icon: Gear, label: 'Настройки' },
] as const;

export const FOOTER_ITEMS: readonly NavItem[] = [
  { href: '/help', icon: CircleQuestion, label: 'Информация' },
  { href: '/logout', icon: ArrowRightFromSquare, label: 'Выход' },
] as const;
