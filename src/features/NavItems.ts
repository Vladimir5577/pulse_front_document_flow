import type { ComponentType } from 'react';

import {
  BookOpen,
  Boxes3,
  Briefcase,
  ChartColumn,
  CopyTransparent,
  Display,
  FaceSmile,
  FileArrowUp,
  FileText,
  Gear,
  ListCheck,
  Person,
  Persons,
  Shield,
  Suitcase,
  Envelope,
  FileArrowLeft,
  FileArrowRightOut
} from '@gravity-ui/icons';
import { PURCHASE_ROLES } from '@/features/Purchases/constants';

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
  ],
} as const;
/** Организации, пользователи, роли. */
export const NAV_DIRECTORY_GROUP: NavGroup = {
  id: 'directory',
  label: 'Справочники',
  requiredRoles: ['ROLE_ADMIN', 'ROLE_ANALYTIC'],
  items: [
    { href: '/organizations', icon: Briefcase, label: 'Организации' },
    { href: '/users', icon: Person, label: 'Пользователи' },
    { href: '/roles', icon: Shield, label: 'Роли', requiredRoles: ['ROLE_ADMIN'] },
  ],
} as const;

export const NAV_ANALYTICS_GROUP: NavGroup = {
  id: 'analytics',
  label: 'Аналитика',
  requiredRoles: ['ROLE_FINANCE', 'ROLE_HR', 'ROLE_CITIZEN_APPEAL', 'ROLE_TKO', 'ROLE_MECHANIC', 'ROLE_CONTRACT_APPLICATION', 'ROLE_ANALYTIC', 'ROLE_ADMIN'],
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
      href: '/analytics-employees', icon: CopyTransparent, label: 'Аналитика кадров',
      requiredRoles: ['ROLE_HR', 'ROLE_ANALYTIC', 'ROLE_ADMIN']
    },
    {
      href: '/analytics-appeals', icon: CopyTransparent, label: 'Аналитика обращений',
      requiredRoles: ['ROLE_CITIZEN_APPEAL', 'ROLE_ANALYTIC', 'ROLE_ADMIN']
    },
    {
      href: '/analytics-tko', icon: CopyTransparent, label: 'Аналитика ТКО',
      requiredRoles: ['ROLE_TKO', 'ROLE_ANALYTIC', 'ROLE_ADMIN']
    },
    {
      href: '/analytics-transport', icon: CopyTransparent, label: 'Аналитика транспорта',
      requiredRoles: ['ROLE_MECHANIC', 'ROLE_ANALYTIC', 'ROLE_ADMIN']
    },
    {
      href: '/analytics-clients-department', icon: CopyTransparent, label: 'Аналитика абонотдела',
      requiredRoles: ['ROLE_CONTRACT_APPLICATION', 'ROLE_ANALYTIC', 'ROLE_ADMIN']
    },
    {
      href: '/analytics-reports', icon: CopyTransparent, label: 'Отчеты',
      requiredRoles: ['ROLE_ADMIN']
    },
  ],
} as const;

/** Роли навигации модуля «Инвентаризация» (видимость; защита — на бэкенде). */
export const INVENTORY_NAV_ROLES = [
  'ROLE_INVENTORY_ADMIN',
  'ROLE_INVENTORY_MOL',
  'ROLE_INVENTORY_VIEWER',
  'ROLE_INVENTORY_DEPT_VIEWER',
  'ROLE_ADMIN',
] as const;

/** Инвентаризация: остатки ТМЦ и справочники модуля. */
export const NAV_INVENTORY_GROUP: NavGroup = {
  id: 'inventory',
  label: 'Инвентаризация',
  requiredRoles: INVENTORY_NAV_ROLES,
  items: [
    { href: '/inventory-stock', icon: Boxes3, label: 'Остатки' },
    // Пересчёт по держателям (go_warehouse_service, `/spa/api/warehouse/*`) — отдельный
    // сервис от остатков ТМЦ выше, поэтому и пункт меню отдельный.
    { href: '/warehouse', icon: ListCheck, label: 'Пересчёт' },
    {
      href: '/inventory-documents',
      icon: FileText,
      label: 'Документы',
      // Реестр документов начальник отдела не видит (матрица доступа, гейт canViewAll
      // в DocumentController::list). Сканы своего отдела он получает точечно по ссылке.
      requiredRoles: [
        'ROLE_INVENTORY_ADMIN',
        'ROLE_INVENTORY_MOL',
        'ROLE_INVENTORY_VIEWER',
        'ROLE_ADMIN',
      ],
    },
    {
      href: '/inventory-devices',
      icon: Display,
      label: 'Устройства',
      // Читают все инвентарные роли; правка и сетевые поля режутся на бэкенде
      // (InventoryApiPresenter::device), в меню различать нечего.
    },
    {
      href: '/inventory-reports',
      icon: ChartColumn,
      label: 'Отчёты по ТМЦ',
      // Отчёты движений и расхода требуют canViewAll; начальнику отдела доступен только
      // срез по подразделениям, ради одной вкладки пункт меню не показываем.
      requiredRoles: [
        'ROLE_INVENTORY_ADMIN',
        'ROLE_INVENTORY_MOL',
        'ROLE_INVENTORY_VIEWER',
        'ROLE_ADMIN',
      ],
    },
    {
      href: '/inventory-reconciliation',
      icon: ListCheck,
      label: 'Сверка с 1С',
      // DEPT_VIEWER сверку не запускает и списка не видит: гейт canViewAll
      // в ReconciliationController::list.
      requiredRoles: [
        'ROLE_INVENTORY_ADMIN',
        'ROLE_INVENTORY_MOL',
        'ROLE_INVENTORY_VIEWER',
        'ROLE_ADMIN',
      ],
    },
    {
      href: '/inventory-import',
      icon: FileArrowUp,
      label: 'Импорт из 1С',
      // Импорт заводит остатки, то есть создаёт материальную ответственность людей —
      // весь ImportController закрыт класс-гейтом ROLE_INVENTORY_ADMIN.
      requiredRoles: ['ROLE_INVENTORY_ADMIN', 'ROLE_ADMIN'],
    },
    { href: '/inventory-dictionaries', icon: BookOpen, label: 'Справочники' },
  ],
} as const;

export const NAV_OTHER_GROUP: NavGroup = {
  id: 'other',
  label: 'Прочее',
  items: [
    { href: '/', icon: CopyTransparent, label: 'Новости компании' },
    { href: '/my-property', icon: Suitcase, label: 'Моё имущество' },
    {
      href: '/citizen-appeals',
      icon: Envelope,
      label: 'Обращения граждан',
      requiredRoles: ['ROLE_CITIZEN_APPEAL', 'ROLE_ADMIN'],
    },
    {
      href: '/contract-applications',
      icon: FileText,
      label: 'Заявки на договор',
      requiredRoles: ['ROLE_CONTRACT_APPLICATION', 'ROLE_ADMIN'],
    },
    // {
    //   href: '/purchases',
    //   icon: Briefcase,
    //   label: 'Закупки',
    //   requiredRoles: PURCHASE_ROLES,
    // },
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
