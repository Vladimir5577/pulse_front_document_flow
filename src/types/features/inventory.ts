/** Типы модуля «Инвентаризация» по контракту `dev_docks/spa_api/inventory/Readme_inventory.md`. */

export interface InventoryPagination {
  current_page: number;
  total_pages: number;
  total_items: number;
  items_per_page: number;
}

// ---------------------------------------------------------------------------
// Справочники
// ---------------------------------------------------------------------------

/** Категория ТМЦ (`/spa/api/inventory/categories`). */
export interface InventoryCategory {
  id: number;
  name: string;
  requires_device_card: boolean;
  note: string | null;
}

/** Единицы измерения номенклатуры (value — латиницей, label — русский текст). */
export type InventoryUnitValue =
  | 'PCS'
  | 'SET'
  | 'PACK'
  | 'METER'
  | 'KG'
  | 'LITER'
  | 'PAIR';

export interface InventoryUnit {
  value: InventoryUnitValue;
  label: string;
}

/** Номенклатура (`/spa/api/inventory/nomenclature`). */
export interface InventoryNomenclature {
  id: number;
  name: string;
  category: { id: number; name: string } | null;
  unit: InventoryUnit;
  is_consumable: boolean;
  code_1c: string | null;
  note: string | null;
}

/** Кабинет (`/spa/api/inventory/rooms`). */
export interface InventoryRoom {
  id: number;
  name: string;
  note: string | null;
}

/** Склад отдела (`/spa/api/inventory/warehouses`). */
export interface InventoryWarehouse {
  id: number;
  name: string;
  department: { id: number; name: string } | null;
  responsible: { id: number; fullName: string } | null;
  note: string | null;
}

/** Тип основания списания (`/spa/api/inventory/basis-types`). */
export interface InventoryBasisType {
  id: number;
  name: string;
}

/** Ключи справочников в redux-слайсе. */
export type InventoryDictionaryKey =
  | 'categories'
  | 'nomenclature'
  | 'rooms'
  | 'warehouses'
  | 'basisTypes';

export interface InventoryDictionaryItemMap {
  categories: InventoryCategory;
  nomenclature: InventoryNomenclature;
  rooms: InventoryRoom;
  warehouses: InventoryWarehouse;
  basisTypes: InventoryBasisType;
}

// ---------------------------------------------------------------------------
// Остатки
// ---------------------------------------------------------------------------

/** Держатель ТМЦ: сотрудник или склад отдела. */
export interface InventoryStockHolder {
  type: 'employee' | 'warehouse';
  id: number;
  name: string;
}

/** Строка остатков (`/spa/api/inventory/stock`, `/stock/my`). */
export interface InventoryStockRow {
  nomenclature: InventoryNomenclature;
  holder: InventoryStockHolder;
  /** Контур МОЛа (склад-источник выдачи). Отсутствует в свёрнутых выборках. */
  managingWarehouse?: { id: number; name: string } | null;
  room?: { id: number; name: string } | null;
  /** Количество строкой (decimal, «как в 1С»). */
  quantity: string;
}

export type InventoryGroupBy = 'nomenclature' | 'holder' | 'room';

// ---------------------------------------------------------------------------
// Документы
// ---------------------------------------------------------------------------

/** Тип документа. Префикс номера: ПР / ВО / ПМ / РХ / СП / СТ. */
export type InventoryDocumentTypeValue =
  | 'receipt_upd'
  | 'initial_balance'
  | 'transfer'
  | 'consumption'
  | 'writeoff'
  | 'reversal';

export interface InventoryDocumentType {
  value: InventoryDocumentTypeValue;
  label: string;
}

export type InventoryDocumentStatusValue = 'draft' | 'posted' | 'reversed';

export interface InventoryDocumentStatus {
  value: InventoryDocumentStatusValue;
  label: string;
}

/** Ссылка на пользователя в ответах документов. */
export interface InventoryUserRef {
  id: number;
  fullName: string;
}

/**
 * Сторона строки в ОТВЕТЕ сервера — вложенная форма.
 * `null` — сторона не задана: у прихода нет `from`, у расхода нет `to`.
 *
 * ⚠ В ЗАПРОСЕ стороны передаются ПЛОСКИМИ полями (`from_holder_user_id` и т.д.) —
 * см. `InventoryDocumentLineInput`. Асимметрия намеренная, это форма бэкенда.
 */
export interface InventoryDocumentLineSide {
  holder: InventoryStockHolder;
  room_id: number | null;
  managing_warehouse_id: number | null;
}

/** Строка документа в ответе (`InventoryApiPresenter::line`). */
export interface InventoryDocumentLine {
  id: number;
  nomenclature: InventoryNomenclature;
  /** Decimal строкой — не приводить к number, потеряется точность. */
  quantity: string;
  price: string | null;
  from: InventoryDocumentLineSide | null;
  to: InventoryDocumentLineSide | null;
  note: string | null;
}

/** Скан документа (`InventoryApiPresenter::file`). */
export interface InventoryDocumentFile {
  id: number;
  filename: string;
  content_type: string;
  size_bytes: number;
  created_at: string | null;
}

/** Документ в списке (`GET /documents`). */
export interface InventoryDocument {
  id: number;
  type: InventoryDocumentType;
  /**
   * ⚠ У черновика номер НЕ `null`: колонка `NOT NULL UNIQUE`, поэтому черновик носит
   * временный `ЧЕРН-<hex>`, а настоящий выдаёт счётчик при проведении.
   * Для показа человеку — только через `inventoryDocumentNumberLabel()`.
   */
  number: string | null;
  doc_date: string | null;
  status: InventoryDocumentStatus;
  external_number: string | null;
  external_date: string | null;
  supplier_name: string | null;
  supplier_inn: string | null;
  basis_type: InventoryBasisType | null;
  reason: string | null;
  comment: string | null;
  reverses_document_id: number | null;
  default_managing_warehouse_id: number | null;
  created_by: InventoryUserRef | null;
  posted_at: string | null;
  posted_by: InventoryUserRef | null;
  created_at: string | null;
  files_count: number;
  lines_count: number;
}

/** Документ с раскрытыми строками и файлами (`GET /documents/{id}`). */
export interface InventoryDocumentDetail extends InventoryDocument {
  lines: InventoryDocumentLine[];
  files: InventoryDocumentFile[];
}

/**
 * Строка документа в ЗАПРОСЕ (плоская форма, `DocumentDraftService::replaceLines`).
 *
 * Держатель задаётся ровно одним из пары `*_holder_user_id` / `*_holder_warehouse_id`.
 * `id` строки не передаётся: PATCH со списком `lines` ПОЛНОСТЬЮ заменяет строки черновика.
 */
export interface InventoryDocumentLineInput {
  nomenclature_id: number;
  /** Decimal строкой, строго > 0. */
  quantity: string;
  price?: string | null;
  from_holder_user_id?: number | null;
  from_holder_warehouse_id?: number | null;
  from_room_id?: number | null;
  from_managing_warehouse_id?: number | null;
  to_holder_user_id?: number | null;
  to_holder_warehouse_id?: number | null;
  to_room_id?: number | null;
  to_managing_warehouse_id?: number | null;
  note?: string | null;
}

/**
 * Тело `POST /documents` (черновик) и `PATCH /documents/{id}`.
 * При PATCH передаются только изменяемые ключи; переданный `lines` заменяет строки целиком.
 */
export interface InventoryDocumentInput {
  /** Обязателен при создании, при PATCH не меняется. */
  type?: InventoryDocumentTypeValue;
  doc_date?: string | null;
  external_number?: string | null;
  external_date?: string | null;
  supplier_name?: string | null;
  supplier_inn?: string | null;
  basis_type_id?: number | null;
  reason?: string | null;
  comment?: string | null;
  default_managing_warehouse_id?: number | null;
  lines?: InventoryDocumentLineInput[];
}

/** Фильтры реестра документов (`GET /documents`). */
export interface InventoryDocumentFilters {
  type: InventoryDocumentTypeValue | '';
  status: InventoryDocumentStatusValue | '';
  dateFrom: string;
  dateTo: string;
  search: string;
}

// ---------------------------------------------------------------------------
// Импорт выгрузок 1С
// ---------------------------------------------------------------------------

/**
 * Формат выгрузки. От него зависит смысл `warehouse_id` в запросе загрузки:
 * `employee_sheet` — склад-контур МОЛа, `stock_sheet` — склад-приёмник.
 */
export type InventoryImportFormatValue = 'stock_sheet' | 'employee_sheet';

export interface InventoryImportFormat {
  value: InventoryImportFormatValue;
  label: string;
}

export type InventoryImportBatchStatusValue =
  | 'parsed'
  | 'partially_applied'
  | 'applied'
  | 'failed';

export interface InventoryImportBatchStatus {
  value: InventoryImportBatchStatusValue;
  label: string;
}

/** Статус строки staging. `applied` — строка уже вошла в черновик и больше не берётся. */
export type InventoryImportRowStatusValue = 'ready' | 'unmatched' | 'rejected' | 'applied';

export interface InventoryImportRowStatus {
  value: InventoryImportRowStatusValue;
  label: string;
}

/**
 * Тип строки файла. В контрольную сумму батча входят только `nomenclature`:
 * заголовки, подразделения и итоги — служебные.
 */
export type InventoryImportRowTypeValue =
  | 'nomenclature'
  | 'employee_header'
  | 'subdivision'
  | 'total'
  | 'skip';

export interface InventoryImportRowType {
  value: InventoryImportRowTypeValue;
  label: string;
}

/**
 * Счётчики батча — контрольная сумма: `recognized + rejected = expected`.
 * Пересчитываются после каждого ручного маппинга.
 */
export interface InventoryImportTotals {
  expected: number;
  recognized: number;
  rejected: number;
}

/** Батч импорта (`InventoryApiPresenter::importBatch`). */
export interface InventoryImportBatch {
  id: number;
  filename: string | null;
  format: InventoryImportFormat | null;
  status: InventoryImportBatchStatus;
  target_warehouse: { id: number; name: string } | null;
  totals: InventoryImportTotals;
  created_by: InventoryUserRef | null;
  created_at: string | null;
}

/**
 * Строка staging (`InventoryApiPresenter::importRow`).
 * `raw_*` — как в файле, `matched_*` — во что сопоставили. Оператор решает расхождение,
 * глядя на исходник, поэтому обе стороны показываем рядом.
 */
export interface InventoryImportRow {
  id: number;
  row_no: number | null;
  row_type: InventoryImportRowType | null;
  status: InventoryImportRowStatus;
  raw_name: string | null;
  raw_fio: string | null;
  raw_subdivision: string | null;
  /** Decimal строкой; `null` — количество в файле не разобралось. */
  quantity: string | null;
  problem: string | null;
  matched_nomenclature: InventoryNomenclature | null;
  matched_user: InventoryUserRef | null;
}

/** Тело `POST /import` (multipart). Файл передаётся отдельным полем формы. */
export interface InventoryImportUploadInput {
  file: File;
  format: InventoryImportFormatValue;
  warehouse_id: number;
  /** Включает автосоздание отсутствующей номенклатуры в указанной категории. */
  auto_category_id?: number | null;
}

/** Тело `PATCH /import/{batchId}/rows/{rowId}` — ручной маппинг проблемной строки. */
export interface InventoryImportRowRemapInput {
  nomenclature_id?: number;
  user_id?: number;
}

/** Ответ `GET /import/{batchId}`. */
export interface InventoryImportBatchViewResponse {
  batch: InventoryImportBatch;
  rows: InventoryImportRow[];
  pagination: InventoryPagination;
}

// ---------------------------------------------------------------------------
// Сверка с 1С
// ---------------------------------------------------------------------------

export type InventoryReconciliationStatusValue = 'draft' | 'in_progress' | 'done';

export interface InventoryReconciliationStatus {
  value: InventoryReconciliationStatusValue;
  label: string;
}

/** Результат сравнения количеств. Ортогонален `resolution_status`. */
export type InventoryComparisonStatusValue =
  | 'ok'
  | 'qty_mismatch'
  | 'missing_in_system'
  | 'missing_in_1c';

export interface InventoryComparisonStatus {
  value: InventoryComparisonStatusValue;
  label: string;
}

/** Решение человека по строке. Заменяет ручные колонки «Выяснить» и «Примечание» из Excel. */
export type InventoryResolutionStatusValue = 'none' | 'to_clarify' | 'explained';

export interface InventoryResolutionStatus {
  value: InventoryResolutionStatusValue;
  label: string;
}

/** Сверка (`InventoryApiPresenter::reconciliation`). */
export interface InventoryReconciliation {
  id: number;
  title: string | null;
  as_of_date: string | null;
  warehouse: { id: number; name: string } | null;
  status: InventoryReconciliationStatus;
  /**
   * Граница журнала движений на момент расчёта. Справка о том, по чему считали;
   * воспроизводимость обеспечивают сохранённые строки, а не пересчёт.
   */
  max_movement_id: number | null;
  lines_count: number;
  created_by: InventoryUserRef | null;
  created_at: string | null;
}

/** Строка сверки (`InventoryApiPresenter::reconciliationLine`). */
export interface InventoryReconciliationLine {
  id: number;
  raw_name: string | null;
  raw_subdivision: string | null;
  /** Во что сопоставили строку файла; `null` — позиция в системе не найдена. */
  nomenclature: InventoryNomenclature | null;
  /** Decimal строкой. `null` — количество в файле не разобралось (статус `to_clarify`). */
  qty_1c: string | null;
  qty_system: string | null;
  comparison_status: InventoryComparisonStatus | null;
  resolution_status: InventoryResolutionStatus;
  note: string | null;
}

/**
 * Сводка шапки экрана (`ReconciliationController::summary`).
 * Ключи `explained`/`to_clarify` считаются по `resolution_status`,
 * остальные — по `comparison_status`, поэтому суммы пересекаются.
 */
export interface InventoryReconciliationSummary {
  total: number;
  ok: number;
  qty_mismatch: number;
  missing_in_system: number;
  missing_in_1c: number;
  explained: number;
  to_clarify: number;
}

/** Тело `POST /reconciliations` (multipart). */
export interface InventoryReconciliationCreateInput {
  file: File;
  /** `Y-m-d` — дата, на которую считается системный остаток. */
  as_of_date: string;
  warehouse_id: number;
}

/** Тело `PATCH /reconciliations/{id}/lines/{lineId}`. */
export interface InventoryReconciliationLineInput {
  resolution_status?: InventoryResolutionStatusValue;
  note?: string | null;
  nomenclature_id?: number;
}

/** Ответ `GET /reconciliations/{id}`. */
export interface InventoryReconciliationViewResponse {
  reconciliation: InventoryReconciliation;
  summary: InventoryReconciliationSummary;
  lines: InventoryReconciliationLine[];
  pagination: InventoryPagination;
}

/** Фильтры строк сверки (`GET /reconciliations/{id}`). */
export interface InventoryReconciliationLineFilters {
  comparisonStatus: InventoryComparisonStatusValue | '';
  resolutionStatus: InventoryResolutionStatusValue | '';
}

/**
 * Коды ошибок модуля. Приходят в теле как `{ error: "<код>" }`.
 *
 * ⚠ Значения — СТРОЧНЫЕ, ровно как в `SpaApiError` на бэкенде
 * (`src/Controller/SpaApi/SpaApiError.php`). Сравнивать строго, без приведения регистра.
 */
export const INVENTORY_ERROR_CODES = {
  NOT_FOUND: 'inventory_not_found',
  NAME_REQUIRED: 'inventory_name_required',
  FILE_REQUIRED: 'inventory_file_required',
  FILE_TOO_LARGE: 'inventory_file_too_large',
  FILE_INVALID_TYPE: 'inventory_file_invalid_type',
  INSUFFICIENT_STOCK: 'inventory_insufficient_stock',
  DOCUMENT_FROZEN: 'inventory_document_frozen',
  DOCUMENT_INVALID_STATUS: 'inventory_document_invalid_status',
  DOCUMENT_INVALID_LINES: 'inventory_document_invalid_lines',
  DOCUMENT_REQUISITES_REQUIRED: 'inventory_document_requisites_required',
  DEVICE_NOT_SUPPORTED: 'inventory_device_not_supported',
  IMPORT_DUPLICATE_FILE: 'inventory_import_duplicate_file',
  IMPORT_INVALID_FORMAT: 'inventory_import_invalid_format',
  REVERSAL_WOULD_GO_NEGATIVE: 'inventory_reversal_would_go_negative',
  ACCESS_DENIED_SCOPE: 'inventory_access_denied_scope',
  CONSUMABLE_ONLY: 'inventory_consumable_only',
  CREDENTIALS_KEY_MISSING: 'inventory_credentials_key_missing',
  IN_USE: 'inventory_in_use',
  INVALID_PAYLOAD: 'inventory_invalid_payload',
  CONCURRENT_RETRY: 'inventory_concurrent_retry',
} as const;

export type InventoryErrorCode =
  (typeof INVENTORY_ERROR_CODES)[keyof typeof INVENTORY_ERROR_CODES];

// ---------------------------------------------------------------------------
// Redux state
// ---------------------------------------------------------------------------

export interface InventoryDictionaryState<T> {
  items: T[];
  pagination: InventoryPagination | null;
  search: string;
  page: number;
  loading: boolean;
  error: string | null;
}

export type InventoryDictionariesState = {
  [K in InventoryDictionaryKey]: InventoryDictionaryState<InventoryDictionaryItemMap[K]>;
};

export interface InventoryStockState {
  rows: InventoryStockRow[];
  pagination: InventoryPagination | null;
  search: string;
  categoryId: string;
  warehouseId: string;
  groupBy: InventoryGroupBy;
  page: number;
  loading: boolean;
  error: string | null;

  /** «Моё имущество» (`GET /stock/my`, свёрнуто по правилу свёртки). */
  my: {
    rows: InventoryStockRow[];
    loading: boolean;
    error: string | null;
  };
}

export interface InventoryDocumentsState {
  items: InventoryDocument[];
  pagination: InventoryPagination | null;
  filters: InventoryDocumentFilters;
  page: number;
  loading: boolean;
  error: string | null;

  /** Открытая карточка документа (`GET /documents/{id}`). */
  current: {
    document: InventoryDocumentDetail | null;
    loading: boolean;
    error: string | null;
    /** Идёт проведение или сторнирование — блокирует кнопки карточки. */
    posting: boolean;
  };
}

export interface InventoryImportState {
  /** Открытый батч; списка загрузок в API нет — экран работает с одним батчем за раз. */
  batch: InventoryImportBatch | null;
  rows: InventoryImportRow[];
  pagination: InventoryPagination | null;
  /** Фильтр строк по статусу; пустая строка — все. */
  statusFilter: InventoryImportRowStatusValue | '';
  page: number;
  loading: boolean;
  error: string | null;
  /** Идёт загрузка файла или apply — блокирует кнопки мастера. */
  submitting: boolean;
  /**
   * Черновики, созданные из этого батча. Повторный apply создаёт НОВЫЙ документ,
   * а не дописывает прежний, поэтому храним список, а не одну ссылку.
   */
  appliedDocuments: InventoryDocument[];
}

export interface InventoryReconciliationState {
  items: InventoryReconciliation[];
  pagination: InventoryPagination | null;
  page: number;
  loading: boolean;
  error: string | null;
  /** Идёт запуск сверки — блокирует форму. */
  submitting: boolean;

  /** Открытая сверка (`GET /reconciliations/{id}`). */
  current: {
    reconciliation: InventoryReconciliation | null;
    summary: InventoryReconciliationSummary | null;
    lines: InventoryReconciliationLine[];
    pagination: InventoryPagination | null;
    filters: InventoryReconciliationLineFilters;
    page: number;
    loading: boolean;
    error: string | null;
    /** id строк, по которым сейчас сохраняется решение. */
    savingLineIds: number[];
  };
}
