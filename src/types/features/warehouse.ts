/**
 * Типы модуля «Инвентаризация» (go_warehouse_service, база `/spa/api/warehouse`).
 *
 * ⚠ Количества (`qtyExpected`, `qtyActual`, `qtyDiff`) приходят СТРОКАМИ: на бэкенде это
 * `NUMERIC(14,3)`. Приводить их к `number` для хранения или отправки нельзя — float
 * испортит значение. Сравнение — через хелперы из `@/features/Warehouse/decimal`.
 */

/** Пагинация списочных ответов: `{ <ресурс>: [...], pagination }`. */
export interface WarehousePagination {
  total: number;
  limit: number;
  offset: number;
}

/** Кто держит позицию. `unknown` приходит от импорта, когда владелец не распознан. */
export type WarehouseHolderType = 'person' | 'department' | 'warehouse' | 'unknown';

/** Итог пересчёта строки. `null` — строку ещё не считали. */
export type WarehouseOutcome = 'found' | 'missing' | 'broken' | 'in_repair' | 'surplus';

/** Что решили по расхождению. */
export type WarehouseResolution = 'written_off' | 'found_later' | 'explained' | 'pending';

/**
 * Строка холдинга — «что за кем числится» (`/holdings`).
 *
 * ⚠ `qtyActual === null` означает «ещё не считали» и это НЕ то же самое, что `'0'`
 * («искали, не нашли»). Путать нельзя: от этого зависит весь итог инвентаризации.
 */
export interface WarehouseHolding {
  id: number;
  itemId: number;
  itemName: string;
  holderType: WarehouseHolderType;
  userId: number | null;
  userFio: string | null;
  departmentId: number | null;
  departmentName: string | null;
  warehouseId: number | null;
  warehouseName: string | null;
  room: string | null;
  invNumber: string | null;
  serialNumber: string | null;
  hostname: string | null;
  ipAddress: string | null;
  macAddress: string | null;
  specs: Record<string, unknown>;
  /** Decimal строкой — не парсить. */
  qtyExpected: string;
  /** Decimal строкой; `null` — не считали. */
  qtyActual: string | null;
  outcome: WarehouseOutcome | null;
  countedAt: string | null;
  note: string | null;
  resolution: WarehouseResolution | null;
  resolutionRef: string | null;
  credentialCount: number;
}

/** Тело `PATCH /holdings/{id}`. Отправляем только изменённые поля. */
export interface WarehouseHoldingPatch {
  /** Decimal строкой. `null` — сбросить факт обратно в «не считали». */
  qtyActual?: string | null;
  outcome?: WarehouseOutcome | null;
  room?: string | null;
  note?: string | null;
  holderType?: WarehouseHolderType;
  userId?: number | null;
  departmentId?: number | null;
  warehouseId?: number | null;
  hostname?: string | null;
  ipAddress?: string | null;
  macAddress?: string | null;
  specs?: Record<string, unknown>;
  /**
   * Решение по расхождению.
   *
   * ⚠ Снять решение можно только ПУСТОЙ СТРОКОЙ, не `null`. На бэкенде поле —
   * `*string` (`internal/dto/request.go:62`), и ветка обновления входит по
   * условию `upd.Resolution != nil`: JSON `null` даёт нулевой указатель, ветка
   * не срабатывает, и поле остаётся прежним — запрос молча ничего не изменит.
   * Пустая строка приезжает непустым указателем, а `nullIfEmpty` превращает её
   * в SQL NULL. Поэтому `''` — это «снять», а `null` — «не трогать».
   */
  resolution?: WarehouseResolution | '' | null;
  /** То же правило, что у `resolution`: очистка — `''`, а не `null`. */
  resolutionRef?: string | null;
}

/** Вид доступа. */
export type WarehouseCredentialKind = 'admin' | 'ssh' | 'wifi' | 'rdp' | 'other';

/**
 * Доступ к технике (`/credentials`).
 * ⚠ Секрета здесь НЕТ и быть не должно: только флаг `hasSecret`.
 * Значение отдаёт только `POST /credentials/{id}/reveal` и живёт исключительно
 * в локальном стейте компонента показа.
 */
export interface WarehouseCredential {
  id: number;
  holdingId: number;
  kind: WarehouseCredentialKind;
  title: string;
  url: string | null;
  login: string | null;
  hasSecret: boolean;
  rotatedAt: string | null;
  wipedAt: string | null;
  note: string | null;
}

/**
 * Строка журнала потерь (`/reports/losses`).
 *
 * Поля перечислены полностью по `internal/dto/dto.go`, `LossResponse`: ручка
 * отдавала `area`, `serialNumber` и `resolutionRef`, а тип их не объявлял, из-за
 * чего они выглядели отсутствующими и до экрана не доходили.
 *
 * ⚠ `resolution` и `discrepancyKind` намеренно `string`, а не узкие объединения:
 * `discrepancyKind` приходит из представления `wh_v_losses` уже по-русски
 * («недостача», «излишек», «поломка», «в ремонте»), а неизвестный код решения
 * лучше показать сырым, чем прочерком (см. `resolutionLabel` в LossesTable).
 */
export interface WarehouseLossRow {
  itemId: number;
  name: string;
  area: string | null;
  holdingId: number;
  holderType: string;
  holderPerson: string | null;
  holderDepartment: string | null;
  warehouse: string | null;
  responsiblePerson: string;
  room: string | null;
  invNumber: string | null;
  serialNumber: string | null;
  qtyExpected: string;
  qtyActual: string | null;
  qtyDiff: string | null;
  discrepancyKind: string;
  outcome: string | null;
  resolution: string | null;
  resolutionRef: string | null;
  note: string | null;
}

/** Форматы файлов импорта (`POST /import`, поле `format`). */
export type WarehouseImportFormat = 'mc04' | 'account10' | 'manual' | 'registry';

/** Отчёт разбора файла (`POST /import` → `{ report }`). */
export interface WarehouseImportReport {
  format: string;
  file: string;
  rowsParsed: number;
  itemsCreated: number;
  holdingsCreated: number;
  holdingsUpdated: number;
  warnings: string[];
  skippedNumbers: string[];
  namelessNumbers: string[];
}

/** Вкладки экрана: три среза холдингов по держателю + журнал потерь. */
export type WarehouseTabId = 'person' | 'department' | 'warehouse' | 'losses';

/** Фильтры обхода: то, что оператор крутит во время пересчёта. */
export interface WarehouseFilters {
  search: string;
  room: string;
  /** «Что ещё не считали» — основной рабочий фильтр обхода. */
  onlyUncounted: boolean;
  /** Только расхождения факта и ожидания. */
  onlyDiff: boolean;
}

export interface WarehouseState {
  tab: WarehouseTabId;
  filters: WarehouseFilters;
  holdings: WarehouseHolding[];
  pagination: WarehousePagination | null;
  offset: number;
  loading: boolean;
  error: string | null;
  /** id строк, по которым сейчас летит PATCH — блокируем повторную отправку. */
  savingHoldingIds: number[];
  rooms: string[];
  losses: {
    rows: WarehouseLossRow[];
    pagination: WarehousePagination | null;
    offset: number;
    loading: boolean;
    error: string | null;
  };
  detail: {
    holdingId: number | null;
    credentials: WarehouseCredential[];
    loading: boolean;
    error: string | null;
  };
}

export interface WarehouseImportState {
  report: WarehouseImportReport | null;
  submitting: boolean;
  error: string | null;
}
