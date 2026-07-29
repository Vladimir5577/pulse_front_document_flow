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

/**
 * Позиция каталога — «что вообще бывает» (`/items`), в отличие от холдинга,
 * который говорит, за кем это числится.
 */
export interface WarehouseItem {
  id: number;
  name: string;
  area: string | null;
  unit: string | null;
  attributes: Record<string, unknown>;
  note: string | null;
}

/**
 * Тело `PATCH /items/{id}`.
 *
 * ⚠ ОЧИСТКА ПОЛЯ — ПУСТАЯ СТРОКА, НЕ `null`. Ровно та же ловушка, что у
 * `WarehouseHoldingPatch.resolution`: на бэкенде поля объявлены как `*string`
 * (`internal/dto/request.go`, `UpdateItemRequest`), а ветка обновления входит
 * по условию `upd.Area != nil` (`internal/repository/item_repository.go`,
 * `ItemRepository.Update`). JSON `null` даёт нулевой указатель — ветка не
 * срабатывает, и запрос молча ничего не меняет. Пустая строка приезжает
 * непустым указателем, а `nullIfEmpty` превращает её в SQL NULL.
 *
 * ⚠ Если не прислать НИ ОДНОГО поля, бэкенд ответит `update_fields_required`,
 * а не тихим успехом.
 */
export interface WarehouseItemPatch {
  /** Раздел каталога. `''` — очистить. */
  area?: string | null;
  /** Единица измерения. `''` — очистить. */
  unit?: string | null;
  /** Замена всего объекта целиком, а не слияние: бэкенд пишет его как есть. */
  attributes?: Record<string, unknown>;
  /** `''` — очистить. */
  note?: string | null;
}

/**
 * Ответ `GET /items/{id}`: позиция вместе со всеми строками закрепления.
 * Холдинги приходят в том же ответе — отдельного запроса за ними не нужно.
 */
export interface WarehouseItemDetail {
  item: WarehouseItem;
  holdings: WarehouseHolding[];
}

/**
 * Фильтры каталога. Это НЕ `WarehouseFilters`: у обхода свои поля (кабинет,
 * «не считали», «расхождение»), у каталога — свои, и общий срез фильтров
 * склеил бы два несвязанных экрана.
 */
export interface WarehouseItemFilters {
  search: string;
  /** Раздел каталога (`area` позиции). */
  area: string;
  /** Только позиции, у которых есть нераспределённый остаток на складе. */
  onlyUnallocated: boolean;
  /** Только позиции с расхождением: недостача, излишек, поломка, ремонт. */
  onlyLosses: boolean;
}

/**
 * Склад (`/warehouses`).
 *
 * Тип назван `WarehouseStorage`, а не `Warehouse`: префикс `Warehouse` здесь
 * означает модуль целиком, а голое имя `Warehouse` уже занято компонентом
 * экрана (`features/Warehouse/index.tsx`) — импорт обоих в один файл столкнулся бы.
 */
export interface WarehouseStorage {
  id: number;
  name: string;
  departmentId: number | null;
  departmentName: string | null;
  responsibleUserId: number | null;
  /** ФИО МОЛ склада: без него недостача по складу безадресна. */
  responsibleUserFio: string | null;
  location: string | null;
  isActive: boolean;
  note: string | null;
}

/** Тело `POST /warehouses`. `isActive` по умолчанию `true` на бэкенде. */
export interface WarehouseStorageInput {
  name: string;
  departmentId?: number | null;
  departmentName?: string | null;
  responsibleUserId?: number | null;
  location?: string | null;
  isActive?: boolean;
  note?: string | null;
}

/**
 * Тело `PATCH /warehouses/{id}`. Обновление частичное: присылаем только то,
 * что меняем.
 *
 * ⚠ `name: ''` — это «не менять», а не «очистить»: ветка входит по
 * `if in.Name != ""` (`internal/repository/warehouse_repository.go`).
 * ⚠ Строковые поля очищаются ПУСТОЙ СТРОКОЙ (`nullIfEmpty`), `null` = «не трогать».
 * ⚠ `departmentId` и `responsibleUserId` очистить нельзя вообще: ветка входит
 * по `!= nil`, поэтому `null` там означает только «не трогать». Снять МОЛ со
 * склада через это API невозможно — можно лишь заменить его другим.
 */
export interface WarehouseStoragePatch {
  name?: string;
  departmentId?: number;
  departmentName?: string;
  responsibleUserId?: number;
  location?: string;
  isActive?: boolean;
  note?: string;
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
 * Тело `POST /credentials`.
 *
 * ⚠ ЭТО ТИП ЗАПРОСА, А НЕ СОСТОЯНИЯ. Значение `secret` живёт только в локальном
 * состоянии формы и в теле запроса. Класть объект этого типа в redux,
 * localStorage, payload экшена или лог нельзя: ради того, чтобы секрет не
 * ходил лишний раз, на бэкенде и заведён отдельный `reveal` с журналом.
 */
export interface WarehouseCredentialInput {
  holdingId: number;
  kind: WarehouseCredentialKind;
  title: string;
  url?: string | null;
  login?: string | null;
  /** Открытым текстом по HTTPS, шифруется на бэкенде немедленно. */
  secret: string;
  note?: string | null;
}

/**
 * Тело `PATCH /credentials/{id}`. Та же оговорка про `secret`, что и у
 * `WarehouseCredentialInput`.
 *
 * ⚠ НЕПУСТОЙ `secret` = смена пароля = ротация: бэкенд проставит `rotatedAt`,
 * и доступ уйдёт из отчёта «что менять после увольнения». Пустая строка — не
 * «оставить как есть», а ошибка `secret_required`; чтобы не менять пароль,
 * поле надо не присылать вовсе.
 * ⚠ Затёртый доступ (`wipedAt !== null`) править нельзя: бэкенд ответит
 * `credential_wiped`. Его журнал просмотров относится к прежнему паролю,
 * поэтому запись не переиспользуется — заводится новая.
 * ⚠ Строковые поля очищаются пустой строкой, `null` = «не трогать».
 */
export interface WarehouseCredentialPatch {
  kind?: WarehouseCredentialKind;
  title?: string;
  url?: string;
  login?: string;
  note?: string;
  secret?: string;
}

/**
 * Итог `DELETE /credentials/{id}`.
 *
 * ⚠ `wiped: true` означает, что запись НЕ исчезла: доступ кто-то смотрел,
 * и строка осталась надгробием ради журнала просмотров, потеряв только секрет.
 * Показывать такое удаление как «строка удалена» нельзя — доступ всё ещё есть
 * в списке, просто без пароля.
 */
export interface WarehouseCredentialDeleteResult {
  wiped: boolean;
  message: string | null;
}

/**
 * Строка отчёта «что менять после увольнения» (`/credentials/to-rotate`):
 * доступы, которые человек видел и которые с тех пор не ротировали.
 *
 * `deviceName` — название техники, к которой доступ, а не название доступа.
 * Затёртые доступы сюда не попадают: ротировать нечего, секрета больше нет.
 */
export interface WarehouseToRotateRow {
  userId: number;
  credentialId: number;
  kind: string;
  title: string;
  deviceName: string;
  invNumber: string | null;
  warehouse: string | null;
  /** Когда человек последний раз смотрел пароль. */
  lastSeenAt: string;
  rotatedAt: string | null;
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

/**
 * Строка сводки по позиции (`/reports/summary`) — сколько числится за людьми,
 * за отделами и лежит нераспределённым, и сколько насчитали по факту.
 *
 * ⚠ Все количества — СТРОКИ (`NUMERIC(14,3)`), и складывать их через
 * `parseFloat` нельзя: именно на этом экране контрольная сумма обязана сойтись
 * до единицы. Сравнение — хелперами из `@/features/Warehouse/decimal`.
 *
 * ⚠ `totalActual` — сумма только ПОСЧИТАННЫХ строк, поэтому меньше
 * `totalExpected` она может быть не из-за недостачи, а из-за незавершённого
 * обхода. Отличить одно от другого позволяет `notCountedRows`: пока он больше
 * нуля, разница ещё ничего не доказывает.
 */
export interface WarehouseSummaryRow {
  itemId: number;
  name: string;
  area: string | null;
  unit: string | null;
  personExpected: string | null;
  departmentExpected: string | null;
  unallocatedExpected: string | null;
  totalExpected: string | null;
  totalActual: string | null;
  /** Сколько строк этой позиции ещё не считали. */
  notCountedRows: number;
}

/** Фильтры сводки: ручка принимает только поиск и раздел. */
export interface WarehouseSummaryFilters {
  search: string;
  area: string;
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

/**
 * Вкладки экрана.
 *
 * Первые четыре — обход: три среза холдингов по держателю плюс журнал потерь.
 * Они делят общий срез фильтров (`filters`) и один перезапрос из `index.tsx`.
 * Остальные — самостоятельные экраны: у каждого своя ручка, свои фильтры и своя
 * загрузка при монтировании (см. `WAREHOUSE_WALK_TABS` в `constants.ts`).
 *
 * ⚠ `warehouse` — это НЕ справочник складов, а срез холдингов с
 * `holder_type=warehouse` («Нераспределённое»). Справочник называется
 * `storages` по той же причине, по которой его тип назван `WarehouseStorage`:
 * соседние `warehouse` и `warehouses` различались бы одной буквой, и опечатка
 * осталась бы валидной для TypeScript, молча открывая не ту вкладку.
 */
export type WarehouseTabId =
  | 'person'
  | 'department'
  | 'warehouse'
  | 'losses'
  | 'summary'
  | 'toRotate'
  | 'items'
  | 'storages';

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
  /** Каталог позиций. */
  items: {
    rows: WarehouseItem[];
    pagination: WarehousePagination | null;
    offset: number;
    filters: WarehouseItemFilters;
    loading: boolean;
    error: string | null;
  };
  /**
   * Справочник складов. Пагинации у ручки нет — список отдаётся целиком,
   * поэтому нет ни `pagination`, ни `offset`.
   */
  warehouses: {
    rows: WarehouseStorage[];
    loading: boolean;
    error: string | null;
  };
  /** Сводка по позициям. */
  summary: {
    rows: WarehouseSummaryRow[];
    pagination: WarehousePagination | null;
    offset: number;
    filters: WarehouseSummaryFilters;
    loading: boolean;
    error: string | null;
  };
  /** «Что менять после увольнения». Пагинации у ручки нет. */
  toRotate: {
    rows: WarehouseToRotateRow[];
    loading: boolean;
    error: string | null;
  };
}

export interface WarehouseImportState {
  report: WarehouseImportReport | null;
  submitting: boolean;
  error: string | null;
}
