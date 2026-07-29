import type {
  WarehouseCredentialKind,
  WarehouseHolderType,
  WarehouseImportFormat,
  WarehouseResolution,
  WarehouseTabId,
} from '@/types/features/warehouse';

/**
 * Строк на странице. Дефолтные 10 из `@/config` для обхода не годятся: оператор
 * идёт по кабинету и листать после каждой десятой позиции — потерянное время.
 */
export const WAREHOUSE_PAGE_SIZE = 50;

export const WAREHOUSE_SEARCH_DEBOUNCE_MS = 400;

/**
 * Вкладки экрана слева направо — по пользе для разового пересчёта: сначала сам
 * обход и его потери, затем сводка (общая картина пересчёта) и ротация доступов
 * (что менять после увольнений), и последними справочники, которые для разового
 * пересчёта почти не нужны.
 */
export const WAREHOUSE_TABS: readonly {
  id: WarehouseTabId;
  label: string;
  /**
   * Вкладка только для администратора инвентаризации. Права всё равно проверяет
   * бэкенд, но показывать пункт, который гарантированно ответит 403, незачем:
   * оператор получил бы красный тост и решил, что модуль сломан.
   */
  adminOnly?: boolean;
}[] = [
  { id: 'person', label: 'Люди' },
  { id: 'department', label: 'Отделы' },
  { id: 'warehouse', label: 'Нераспределённое' },
  { id: 'losses', label: 'Потери' },
  { id: 'summary', label: 'Сводка' },
  // Единственная вкладка под админом: `CredentialService.ToRotate` открывается
  // через `requireAdmin`, тогда как каталогу, сводке и списку складов на
  // бэкенде хватает права чтения — им гейт не нужен.
  { id: 'toRotate', label: 'Ротация доступов', adminOnly: true },
  { id: 'items', label: 'Каталог' },
  { id: 'storages', label: 'Склады' },
];

/**
 * Вкладки обхода: они делят один срез фильтров (`state.warehouse.filters`) и
 * перезапрашиваются централизованно из `index.tsx`.
 *
 * Остальные вкладки грузят себя сами при монтировании и держат собственные
 * фильтры, поэтому попадать сюда не должны: общий перезапрос отправлял бы за
 * ними ещё и бесполезный `GET /holdings`, а над их таблицами висели бы чужие
 * условия обхода — кабинет и «что ещё не считали», к сводке, каталогу и складам
 * отношения не имеющие.
 */
export const WAREHOUSE_WALK_TABS: readonly WarehouseTabId[] = [
  'person',
  'department',
  'warehouse',
  'losses',
];

/**
 * `holder_type` для вкладки. `null` означает, что холдинги вкладка не
 * запрашивает вовсе: у «Потерь» своя ручка отчёта, а сводка, ротация, каталог
 * и склады ходят каждый в свою.
 */
export const WAREHOUSE_TAB_HOLDER_TYPE: Record<WarehouseTabId, WarehouseHolderType | null> = {
  person: 'person',
  department: 'department',
  warehouse: 'warehouse',
  losses: null,
  summary: null,
  toRotate: null,
  items: null,
  storages: null,
};

export const WAREHOUSE_HOLDER_TYPE_LABELS: Record<WarehouseHolderType, string> = {
  person: 'Сотрудник',
  department: 'Отдел',
  warehouse: 'Склад',
  unknown: 'Не определён',
};

export const WAREHOUSE_RESOLUTION_LABELS: Record<WarehouseResolution, string> = {
  written_off: 'Списано',
  found_later: 'Нашлось позже',
  explained: 'Объяснено',
  pending: 'В разборе',
};

/**
 * Варианты решения в порядке разбора расхождения: сначала то, чем разбор
 * заканчивается чаще всего, «В разборе» — последним, как промежуточное
 * состояние, а не итог.
 */
export const WAREHOUSE_RESOLUTION_CHOICES: readonly {
  value: WarehouseResolution;
  label: string;
  hint: string;
}[] = [
  {
    value: 'written_off',
    label: WAREHOUSE_RESOLUTION_LABELS.written_off,
    hint: 'Пропажа или поломка списана актом. Нужен номер документа.',
  },
  {
    value: 'found_later',
    label: WAREHOUSE_RESOLUTION_LABELS.found_later,
    hint: 'Вещь нашлась после пересчёта — списывать нечего.',
  },
  {
    value: 'explained',
    label: WAREHOUSE_RESOLUTION_LABELS.explained,
    hint: 'Расхождение объяснено (передана, в другом кабинете, ошибка учёта).',
  },
  {
    value: 'pending',
    label: WAREHOUSE_RESOLUTION_LABELS.pending,
    hint: 'Разбираемся. Строка остаётся в работе.',
  },
];

/**
 * Списание без ссылки на документ бухгалтерия не примет: в этом и смысл
 * `resolution_ref`. Остальным решениям документ не нужен.
 */
export const WAREHOUSE_RESOLUTION_REQUIRES_REF: WarehouseResolution = 'written_off';

export const WAREHOUSE_CREDENTIAL_KIND_LABELS: Record<WarehouseCredentialKind, string> = {
  admin: 'Админка',
  ssh: 'SSH',
  wifi: 'Wi-Fi',
  rdp: 'RDP',
  other: 'Прочее',
};

export const WAREHOUSE_IMPORT_FORMAT_CHOICES: readonly {
  value: WarehouseImportFormat;
  label: string;
}[] = [
  { value: 'mc04', label: 'МЦ-04 (карточки учёта)' },
  { value: 'account10', label: 'Счёт 10 (материалы)' },
  { value: 'manual', label: 'Ручная таблица' },
  { value: 'registry', label: 'Реестр техники' },
];

/** Секрет показываем недолго: автоскрытие, чтобы пароль не висел на экране забытым. */
export const WAREHOUSE_SECRET_AUTOHIDE_MS = 30_000;
