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
  /**
   * ⚠ `null` в разрезе `group_by=nomenclature`: держателей у позиции несколько,
   * и назвать одного нельзя. Выдумывать «первого» бэкенд не станет.
   */
  holder: InventoryStockHolder | null;
  /** Контур МОЛа (склад-источник выдачи). Отсутствует в свёрнутых выборках. */
  managingWarehouse?: { id: number; name: string } | null;
  room?: { id: number; name: string } | null;
  /** Количество строкой (decimal, «как в 1С»). */
  quantity: string;
}

/**
 * Разрез свёртки остатков (`group_by`).
 * `''` — детальные строки со всеми разрезами (контур и кабинет видны).
 */
export type InventoryGroupBy = '' | 'nomenclature' | 'holder' | 'room';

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
// Отчёты и аудит
// ---------------------------------------------------------------------------

/** Период отчёта, как его вернул сервер (может отличаться от запрошенного: см. ниже). */
export interface InventoryReportPeriod {
  from: string;
  to: string;
}

/**
 * Фильтр периода. Без дат сервер берёт последние 30 дней.
 * Перевёрнутый диапазон он разворачивает, а не отвергает, — и возвращает фактический
 * период в `period`, поэтому шапку отчёта надо рисовать по ответу, а не по форме.
 */
export interface InventoryReportFilters {
  from: string;
  to: string;
}

/** Строка `GET /reports/stock-by-department`. */
export interface InventoryStockByDepartmentRow {
  department: { id: number; name: string } | null;
  /** Сколько разных строк остатка попало в подразделение. */
  positions: number;
  quantity: string;
}

/** Строка `GET /reports/consumption`. */
export interface InventoryConsumptionReportRow {
  nomenclature: InventoryNomenclature;
  /** `null`, когда разрез по устройствам не запрашивали. */
  device: { id: number; name: string } | null;
  quantity: string;
  /** Сколько отдельных движений расхода вошло в строку. */
  entries: number;
}

/**
 * Запись журнала изменений (`GET /history`).
 *
 * `payload` — произвольный объект события. Секретов в нём нет по построению:
 * `InventoryHistoryService` вырезает значения по подстроке в имени ключа
 * (login/pass/secret/cipher/token/credential/key) и подставляет `[REDACTED]`.
 */
export interface InventoryHistoryEntry {
  id: number;
  entity_type: string;
  entity_id: number;
  action: string;
  payload: Record<string, unknown> | null;
  user: InventoryUserRef | null;
  created_at: string | null;
}

/**
 * Предупреждение проведения (`POST /documents/{id}/post` → `warnings`).
 *
 * ⚠ Это НЕ ошибка: документ уже проведён. Показывать предупреждающим тоном,
 * но не как отказ — иначе человек решит, что операция не прошла, и повторит её.
 */
export interface InventoryPostWarning {
  code: string;
  nomenclature_id?: number;
  active_cards?: number;
  stock?: string;
  [key: string]: unknown;
}

// ---------------------------------------------------------------------------
// Устройства (карточки-паспорта)
// ---------------------------------------------------------------------------

export type InventoryDeviceStatusValue =
  | 'in_service'
  | 'in_storage'
  | 'in_repair'
  | 'written_off';

export interface InventoryDeviceStatus {
  value: InventoryDeviceStatusValue;
  label: string;
}

/**
 * Где устройство сейчас. Размещение НЕ хранится в карточке — вычисляется по последнему
 * приходящему движению с этим `device_id`; второй источник истины разъехался бы
 * с журналом при первом сторно.
 *
 * `source`: `movement` — по журналу; `manual` — движений нет, показана ручная пометка
 * `manual_location`; `unknown` — нет ни того, ни другого.
 */
export interface InventoryDeviceLocation {
  holder: InventoryStockHolder | null;
  room: { id: number; name: string } | null;
  source: 'movement' | 'manual' | 'unknown';
  movement_id: number | null;
  operation_date: string | null;
}

/**
 * Карточка устройства (`InventoryApiPresenter::device`).
 *
 * ⚠ Сетевые поля приходят `null`, если у пользователя нет права их видеть —
 * различить «нет доступа» и «поле не заполнено» можно ТОЛЬКО по `network_visible`.
 * Показывать «—» вместо адреса, когда `network_visible === false`, неверно:
 * это выглядит как незаполненное поле и провоцирует его «дозаполнить».
 */
export interface InventoryDevice {
  id: number;
  name: string;
  nomenclature: InventoryNomenclature | null;
  inventory_number: string | null;
  serial_number: string | null;
  status: InventoryDeviceStatus;
  network_visible: boolean;
  ip_address: string | null;
  mac_address: string | null;
  hostname: string | null;
  /** Честно «указано вручную»; применяется, только когда движений нет. */
  manual_location: string | null;
  location: InventoryDeviceLocation | null;
  specs: unknown;
  note: string | null;
  credentials_count: number;
  repairs_count: number;
  created_at: string | null;
  updated_at: string | null;
}

/** Тело `POST /devices` и `PATCH /devices/{id}`. */
export interface InventoryDeviceInput {
  name?: string;
  /** Обязательна при создании; менять её может только администратор. */
  nomenclature_id?: number;
  inventory_number?: string | null;
  serial_number?: string | null;
  ip_address?: string | null;
  mac_address?: string | null;
  hostname?: string | null;
  status?: InventoryDeviceStatusValue;
  manual_location?: string | null;
  specs?: unknown;
  note?: string | null;
}

export interface InventoryDeviceFilters {
  search: string;
  status: InventoryDeviceStatusValue | '';
  nomenclatureId: string;
}

export type InventoryCredentialKindValue = 'admin' | 'web' | 'ssh' | 'snmp' | 'other';

export interface InventoryCredentialKind {
  value: InventoryCredentialKindValue;
  label: string;
}

/**
 * Доступ к устройству БЕЗ секрета. Логин и пароль сюда не попадают никогда —
 * только через отдельный вызов reveal.
 *
 * `is_wiped` — доступ удаляли при непустом журнале просмотров: строку удалить нельзя
 * (в БД RESTRICT), поэтому затёрт сам секрет, а запись осталась следом для аудита.
 */
export interface InventoryDeviceCredential {
  id: number;
  device_id: number | null;
  kind: InventoryCredentialKind;
  title: string;
  url: string | null;
  key_version: number;
  is_wiped: boolean;
  note: string | null;
  created_at: string | null;
  updated_at: string | null;
}

/** Тело `POST /devices/{id}/credentials` и `PATCH /credentials/{cid}`. */
export interface InventoryDeviceCredentialInput {
  title?: string;
  kind?: InventoryCredentialKindValue;
  url?: string | null;
  note?: string | null;
  /**
   * При PATCH секрет перезаписывается, ТОЛЬКО если передан `login` или `password`:
   * иначе правка заголовка стёрла бы пароль.
   */
  login?: string | null;
  password?: string | null;
}

/**
 * Ответ `POST /credentials/{cid}/reveal`.
 *
 * ⚠ Значение живёт ровно столько, сколько показано на экране. В redux, localStorage,
 * URL и логи не класть; ответ приходит с `Cache-Control: no-store`.
 */
export interface InventoryRevealedSecret {
  login: string | null;
  password: string | null;
}

export interface InventoryDeviceRepair {
  id: number;
  device_id: number | null;
  repair_date: string | null;
  description: string;
  /** Decimal строкой (DECIMAL(14,2)) — не приводить к number. */
  cost: string | null;
  performed_by: string | null;
  created_by: InventoryUserRef | null;
  created_at: string | null;
}

export interface InventoryDeviceRepairInput {
  repair_date?: string;
  description?: string;
  cost?: string | null;
  performed_by?: string | null;
}

/**
 * Запись журнала просмотров кредов. Названия денормализованы в самой записи:
 * журнал обязан пережить удаление устройства и доступа.
 */
export interface InventoryCredentialViewLog {
  id: number;
  credential_id: number | null;
  credential_title: string;
  device_name: string;
  user: InventoryUserRef | null;
  created_at: string | null;
}

/** Движение ТМЦ (`InventoryApiPresenter::movement`). */
export interface InventoryMovement {
  id: number;
  document: {
    id: number;
    number: string | null;
    type: InventoryDocumentType;
  } | null;
  nomenclature: InventoryNomenclature;
  /** +1 приход в разрез, −1 расход из разреза. */
  direction: number;
  quantity: string;
  holder: InventoryStockHolder | null;
  room: { id: number; name: string } | null;
  device_id: number | null;
  operation_date: string | null;
}

/** Свёрнутый расход материалов в устройство: `GET /devices/{id}/consumption`. */
export interface InventoryDeviceConsumptionTotal {
  nomenclature: InventoryNomenclature;
  quantity: string;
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

/** Ответ `GET /import` — реестр прошлых загрузок. */
export interface InventoryImportBatchListResponse {
  batches: InventoryImportBatch[];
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

export interface InventoryDevicesState {
  items: InventoryDevice[];
  pagination: InventoryPagination | null;
  filters: InventoryDeviceFilters;
  page: number;
  loading: boolean;
  error: string | null;

  /** Открытая карточка со вкладками. */
  current: {
    device: InventoryDevice | null;
    credentials: InventoryDeviceCredential[];
    repairs: InventoryDeviceRepair[];
    movements: InventoryMovement[];
    consumption: InventoryMovement[];
    consumptionTotals: InventoryDeviceConsumptionTotal[];
    viewLog: InventoryCredentialViewLog[];
    loading: boolean;
    error: string | null;
    saving: boolean;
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
