import type { ComponentType } from 'react';

import {
  Box,
  Briefcase,
  ChartColumn,
  Comment,
  CopyTransparent,
  FaceSmile,
  FileText,
  Gear,
  ListCheck,
  PencilToSquare,
  Person,
  Persons,
  Shield,
  Envelope,
  FileArrowLeft,
  FileArrowRightOut,
  CircleCheck,
  GeoPolygons,
  Handset,
} from '@gravity-ui/icons';

export type NavItem = {
  readonly href: string;
  readonly label: string;
  readonly className?: string;
  readonly icon?: ComponentType<{ className?: string }>;
  readonly badge?: string;
  readonly disabled?: boolean;
  /** Пункт виден, если у пользователя есть хотя бы одна из ролей (ROLE_ADMIN видит всегда). */
  readonly requiredRoles?: readonly string[];
};

/** Группа в боковом меню (HeroUI `Sidebar.Group` + `Sidebar.GroupLabel`). */
export type NavGroup = {
  readonly id?: string;
  readonly label?: string;
  readonly items: readonly NavItem[];
  /** Группа видна, если у пользователя есть хотя бы одна из ролей */
  readonly requiredRoles?: readonly string[];
  /** Кнопка «+» в заголовке группы (как у «Проекты»). */
  readonly headerAction?: {
    readonly href: string;
    readonly ariaLabel: string;
    readonly tooltip: string;
  };
  /** Меню «⋮» в заголовке группы для второстепенных / админских разделов. */
  readonly headerMenu?: {
    readonly ariaLabel: string;
    readonly tooltip: string;
    readonly requiredRoles?: readonly string[];
    readonly items: readonly NavItem[];
  };
};
/** Документооборот, Входящие документы, Исходящие документы. */
export const NAV_DOCUMENTFLOW_GROUP: NavGroup = {
  id: 'documents',
  label: 'Документооборот',
  headerAction: {
    href: '/documents-flow',
    ariaLabel: 'Новый документ',
    tooltip: 'Новый документ',
  },
  items: [
    { href: '/document-in', icon: FileArrowRightOut, label: 'Входящие документы' },
    { href: '/document-out', icon: FileArrowLeft, label: 'Исходящие документы' },
    { href: '/acknowledgment', icon: CircleCheck, label: 'К ознакомлению' },
  ],
} as const;

/** Справочники. */
export const NAV_DIRECTORY_GROUP: NavGroup = {
  id: 'directory',
  label: 'Справочники',
  requiredRoles: ['ROLE_ADMIN', 'ROLE_ANALYTIC', 'ROLE_MANAGER'],
  items: [
    { href: '/organizations', icon: Briefcase, label: 'Организации', requiredRoles: ['ROLE_ADMIN', 'ROLE_ANALYTIC'] },
    { href: '/users', icon: Person, label: 'Пользователи', requiredRoles: ['ROLE_ADMIN', 'ROLE_ANALYTIC', 'ROLE_MANAGER'] },
    { href: '/projects-list', icon: ListCheck, label: 'Проекты', requiredRoles: ['ROLE_ADMIN'] },
    { href: '/roles', icon: Shield, label: 'Роли', requiredRoles: ['ROLE_ADMIN'] },
  ],
} as const;

export const NAV_ANALYTICS_GROUP: NavGroup = {
  id: 'analytics',
  label: 'Аналитика',
  requiredRoles: ['ROLE_FINANCE', 'ROLE_HR', 'ROLE_CITIZEN_APPEAL', 'ROLE_CLIENTS_DEPARTMENT', 'ROLE_TKO', 'ROLE_MECHANIC', 'ROLE_CONTRACT_APPLICATION', 'ROLE_ANALYTIC', 'ROLE_ADMIN'],
  headerMenu: {
    ariaLabel: 'Настройки аналитики',
    tooltip: 'Настройки аналитики',
    requiredRoles: ['ROLE_ADMIN'],
    items: [
      { href: '/analytics-settings/metrics', icon: ChartColumn, label: 'Метрики', requiredRoles: ['ROLE_ADMIN'] },
      { href: '/analytics-settings/boards', icon: ListCheck, label: 'Доски', requiredRoles: ['ROLE_ADMIN'] },
    ],
  },
  items: [
    {
      href: '/analytics-summary', icon: ChartColumn, label: 'Рейтинг филиалов',
      className:
        '[&_.sidebar-menu-label-text]:font-bold [&_[data-slot=sidebar-menu-icon]]:text-foreground',
      requiredRoles: ['ROLE_ANALYTIC', 'ROLE_ADMIN']
    },
    {
      href: '/analytics-finance', icon: CopyTransparent, label: 'Аналитика финансов',
      requiredRoles: ['ROLE_FINANCE', 'ROLE_ANALYTIC', 'ROLE_ADMIN']
    },
    {
      href: '/analytics-appeals', icon: CopyTransparent, label: 'Аналитика обращений',
      requiredRoles: ['ROLE_CITIZEN_APPEAL', 'ROLE_ANALYTIC', 'ROLE_ADMIN']
    },
    {
      href: '/analytics-clients-department', icon: CopyTransparent, label: 'Аналитика абонотдела',
      requiredRoles: ['ROLE_CONTRACT_APPLICATION', 'ROLE_ANALYTIC', 'ROLE_ADMIN']
    },
    {
      href: '/analytics-transport', icon: CopyTransparent, label: 'Аналитика транспорта',
      requiredRoles: ['ROLE_MECHANIC', 'ROLE_ANALYTIC', 'ROLE_ADMIN']
    },
    {
      href: '/analytics-employees', icon: CopyTransparent, label: 'Аналитика кадров',
      requiredRoles: ['ROLE_HR', 'ROLE_ANALYTIC', 'ROLE_ADMIN']
    },
    {
      href: '/analytics-reports', icon: CopyTransparent, label: 'Отчеты',
      requiredRoles: ['ROLE_FINANCE', 'ROLE_HR', 'ROLE_CITIZEN_APPEAL', 'ROLE_CLIENTS_DEPARTMENT', 'ROLE_MECHANIC', 'ROLE_CONTRACT_APPLICATION', 'ROLE_ANALYTIC', 'ROLE_ADMIN']
    },
    {
      href: '/analytics-tko', icon: CopyTransparent, label: 'Аналитика ТКО',
      requiredRoles: ['ROLE_TKO', 'ROLE_ANALYTIC', 'ROLE_ADMIN']
    },
    {
      href: '/tko-fill', icon: PencilToSquare, label: 'Заполнение ТКО',
      requiredRoles: ['ROLE_TKO', 'ROLE_ANALYTIC', 'ROLE_ADMIN']
    },
    {
      href: '/polygons',
      icon: GeoPolygons,
      label: 'Полигоны с весами',
      requiredRoles: ['ROLE_ADMIN'],
    },
  ],
} as const;

/**
 * Сервисы предприятия.
 *
 * «Моё имущество» на `/inventory` доступно любому сотруднику. Админские экраны
 * (список, УПД, категории, доступы) — вложенные маршруты `/inventory/*`.
 */
export const NAV_INVENTORY_GROUP: NavGroup = {
  id: 'inventory',
  label: 'Сервисы предприятия',
  items: [
    {
      href: '/file-groups',
      icon: FileText,
      label: 'Файлы',
    },
    { href: '/inventory', icon: Box, label: 'Имущество' },
    {
      href: '/purchases',
      icon: Briefcase,
      label: 'Закупки',
    },
    {
      href: '/citizen-appeals',
      icon: Envelope,
      label: 'Обращения граждан',
      requiredRoles: ['ROLE_CITIZEN_APPEAL', 'ROLE_ADMIN'],
    },
    {
      href: '/voicemail',
      icon: Handset,
      label: 'Голосовые сообщения',
      requiredRoles: ['ROLE_CITIZEN_APPEAL', 'ROLE_CITIZEN_APPEAL_VOICEMAIL', 'ROLE_ANALYTIC', 'ROLE_ADMIN'],
    },
    {
      href: '/contract-applications',
      icon: FileText,
      label: 'Заявки на договор',
      requiredRoles: ['ROLE_CONTRACT_APPLICATION', 'ROLE_ADMIN'],
    },
    {
      href: '/vacancies',
      icon: Persons,
      label: 'Вакансии',
      requiredRoles: ['ROLE_HR', 'ROLE_ADMIN'],
    },
    {
      href: '/vacancies-feedback',
      icon: Persons,
      label: 'Отклики на вакансии',
      requiredRoles: ['ROLE_HR', 'ROLE_ADMIN'],
    },
  ],
} as const;

export const NAV_OTHER_GROUP: NavGroup = {
  id: 'other',
  label: 'Прочее',
  items: [
    { href: '/', icon: CopyTransparent, label: 'Новости компании' },
    { href: '/ai-chat', icon: Comment, label: 'ИИ-агент' },
    { href: '/rest', icon: FaceSmile, label: 'Отдых' },
  ],
} as const;

/** Секции бокового меню (кроме footer). */
export const NAV_GROUPS: readonly NavGroup[] = [
  NAV_DOCUMENTFLOW_GROUP,
  NAV_DIRECTORY_GROUP,
  NAV_ANALYTICS_GROUP,
  NAV_INVENTORY_GROUP,
  NAV_OTHER_GROUP,
] as const;

/** Плоский список для обратной совместимости. */
export const NAV_ITEMS: readonly NavItem[] = [
  ...NAV_DOCUMENTFLOW_GROUP.items,
  ...NAV_DIRECTORY_GROUP.items,
  ...NAV_ANALYTICS_GROUP.items,
  ...NAV_INVENTORY_GROUP.items,
  ...NAV_OTHER_GROUP.items,
] as const;

export const FOOTER_ITEMS: readonly NavItem[] = [
  { href: '/account', icon: Gear, label: 'Настройки' },
] as const;
