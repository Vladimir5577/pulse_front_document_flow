export const INVENTORY_STATUS_CHOICES = [
  { value: 'in_stock', label: 'На складе' },
  { value: 'in_use', label: 'В эксплуатации' },
  { value: 'under_repair', label: 'В ремонте' },
  { value: 'written_off', label: 'Списан' },
] as const;

export const INVENTORY_OWNERSHIP_CHOICES = [
  { value: 'unassigned', label: 'Не присвоенные' },
  { value: 'fired', label: 'У уволенных' },
  /** Открывает UserAssignDialog; в query уходит assigned_to_id, не этот value. */
  { value: 'user', label: 'Выбрать владельца' },
] as const;

export const INVENTORY_OWNERSHIP_PICK_USER = 'user';

/** Значение фильтра категории, означающее «не разобрано» (no_category=1). */
export const INVENTORY_NO_CATEGORY = 'none';

export const DEFAULT_INVENTORY_PAGE_SIZE = 20;

/** Потолок пачки при заведении. Совпадает с проверкой в ItemController::create. */
export const MAX_ITEM_QUANTITY = 100;

/**
 * Кого пускать в модуль. Хватает одной роли: `/spa/api/me` отдаёт роли уже
 * раскрытыми по иерархии, поэтому у ROLE_ADMIN и ROLE_INVENTORY_ADMIN она тоже
 * есть в списке. Совпадает с гейтом контроллеров на бэкенде.
 */
export const INVENTORY_ROLES = ['ROLE_INVENTORY_MANAGER'] as const;

/** Справочником категорий распоряжается главный администратор инвентаризации. */
export const INVENTORY_ADMIN_ROLES = ['ROLE_INVENTORY_ADMIN'] as const;

export const INVENTORY_DETAIL_MIN_SIZE = 30;
export const INVENTORY_DETAIL_DEFAULT_SIZE = 50;
export const INVENTORY_DETAIL_MAX_SIZE = 80;

export const INVENTORY_RESIZABLE_AUTO_SAVE_ID = 'inventory:detail';
export const INVENTORY_LIST_PANEL_ID = 'inventory-list';
export const INVENTORY_DETAIL_PANEL_ID = 'inventory-detail';
