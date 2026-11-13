export interface WeighingSection {
  href: string;
  label: string;
  description: string;
  /** Совпадение по точному пути (для корневого раздела). */
  exact?: boolean;
  status: 'ready' | 'in-progress' | 'planned';
}

export const WEIGHING_SECTIONS: readonly WeighingSection[] = [
  {
    href: '/weighing/overview',
    label: 'Обзор',
    description: 'Состояние модуля и ближайшие шаги',
    exact: true,
    status: 'ready',
  },
  {
    href: '/weighing/operator',
    label: 'Пульт',
    description: 'Рабочее место оператора: вес, рейс, камеры',
    status: 'in-progress',
  },
  {
    href: '/weighing/journal',
    label: 'Журнал',
    description: 'Взвешивания, пропуска, аудит',
    status: 'ready',
  },
  {
    href: '/weighing/audit',
    label: 'Аудит',
    description: 'История действий по рейсам',
    status: 'ready',
  },
  {
    href: '/weighing/passes',
    label: 'Пропуска',
    description: 'Реестр и активность пропусков',
    status: 'ready',
  },
  {
    href: '/weighing/dictionaries',
    label: 'Справочники',
    description: 'Транспорт, грузы, контрагенты, КФХ',
    status: 'ready',
  },
  {
    href: '/weighing/reports',
    label: 'Отчёты',
    description: 'Бланки, документы, печать',
    status: 'ready',
  },
  {
    href: '/weighing/settings',
    label: 'Настройки',
    description: 'Посты, оборудование, права, интеграции',
    status: 'in-progress',
  },
  {
    href: '/weighing/permissions',
    label: 'Права',
    description: 'Матрица прав групп',
    status: 'ready',
  },
  {
    href: '/weighing/users',
    label: 'Пользователи',
    description: 'Привязка к весовым',
    status: 'ready',
  },
  {
    href: '/weighing/stations',
    label: 'Станции',
    description: 'Весовые и терминалы',
    status: 'ready',
  },
  {
    href: '/weighing/cameras',
    label: 'Камеры',
    description: 'Видеонаблюдение весовой',
    status: 'ready',
  },
  {
    href: '/weighing/licenses',
    label: 'Лицензии',
    description: 'Модули, срок действия, места',
    status: 'ready',
  },
] as const;

export const WEIGHING_STATUS_LABEL: Record<WeighingSection['status'], string> = {
  ready: 'Готово',
  'in-progress': 'В работе',
  planned: 'Запланировано',
};

export const WEIGHING_STATUS_COLOR: Record<
  WeighingSection['status'],
  'success' | 'warning' | 'default'
> = {
  ready: 'success',
  'in-progress': 'warning',
  planned: 'default',
};
