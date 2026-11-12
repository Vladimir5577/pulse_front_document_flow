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
    status: 'planned',
  },
  {
    href: '/weighing/journal',
    label: 'Журнал',
    description: 'Взвешивания, пропуска, аудит',
    status: 'planned',
  },
  {
    href: '/weighing/dictionaries',
    label: 'Справочники',
    description: 'Транспорт, грузы, контрагенты, КФХ',
    status: 'in-progress',
  },
  {
    href: '/weighing/reports',
    label: 'Отчёты',
    description: 'Бланки, документы, печать',
    status: 'planned',
  },
  {
    href: '/weighing/settings',
    label: 'Настройки',
    description: 'Посты, оборудование, права, интеграции',
    status: 'planned',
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
