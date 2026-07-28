import type { InventoryDictionaryKey } from '@/types/features/inventory';

export const INVENTORY_API = '/spa/api/inventory';

export function inventoryUrl(path: string, query?: URLSearchParams): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const base = `${INVENTORY_API}${normalizedPath}`;
  if (!query || query.toString() === '') {
    return base;
  }

  return `${base}?${query.toString()}`;
}

/** Пути справочников относительно `INVENTORY_API`. */
export const INVENTORY_DICTIONARY_PATHS: Record<InventoryDictionaryKey, string> = {
  categories: '/categories',
  nomenclature: '/nomenclature',
  rooms: '/rooms',
  warehouses: '/warehouses',
  basisTypes: '/basis-types',
};

/** Ключи массива в ответе списка `{<ресурс>: [...], pagination}`. */
export const INVENTORY_DICTIONARY_RESPONSE_KEYS: Record<InventoryDictionaryKey, string> = {
  categories: 'categories',
  nomenclature: 'nomenclature',
  rooms: 'rooms',
  warehouses: 'warehouses',
  basisTypes: 'basis_types',
};

// ---------------------------------------------------------------------------
// Документы
// ---------------------------------------------------------------------------

export const INVENTORY_DOCUMENTS_PATH = '/documents';

export function inventoryDocumentPath(id: number): string {
  return `${INVENTORY_DOCUMENTS_PATH}/${id}`;
}

/** Проведение документа: черновик → проведён. */
export function inventoryDocumentPostPath(id: number): string {
  return `${INVENTORY_DOCUMENTS_PATH}/${id}/post`;
}

/** Сторнирование: создаёт зеркальный документ, оригинал переходит в «сторнирован». */
export function inventoryDocumentReversePath(id: number): string {
  return `${INVENTORY_DOCUMENTS_PATH}/${id}/reverse`;
}

/** Загрузка скана (multipart, поле `file`; только для черновика). */
export function inventoryDocumentAttachmentsPath(id: number): string {
  return `${INVENTORY_DOCUMENTS_PATH}/${id}/attachments`;
}

/** Скачивание скана; `inline` — открыть в браузере вместо загрузки. */
export function inventoryAttachmentDownloadUrl(fileId: number, inline = false): string {
  const query = inline ? new URLSearchParams({ inline: '1' }) : undefined;

  return inventoryUrl(`/attachments/${fileId}/download`, query);
}

export function inventoryAttachmentPath(fileId: number): string {
  return `/attachments/${fileId}`;
}

// ---------------------------------------------------------------------------
// Отчёты и аудит
// ---------------------------------------------------------------------------

/** Остатки в разрезе подразделений: за кем что закреплено. */
export const INVENTORY_REPORT_STOCK_BY_DEPARTMENT_PATH = '/reports/stock-by-department';

/** Журнал движений за период: `from`, `to`, `warehouse_id?`, `nomenclature_id?`. */
export const INVENTORY_REPORT_MOVEMENTS_PATH = '/reports/movements';

/** Расход материалов за период: `from`, `to`, `device_id?`, `by_device?`. */
export const INVENTORY_REPORT_CONSUMPTION_PATH = '/reports/consumption';

/** Журнал изменений сущности: `entity_type`, `entity_id`. */
export const INVENTORY_HISTORY_PATH = '/history';

/** Типы сущностей в журнале изменений — ровно те, что пишет бэкенд. */
export const INVENTORY_HISTORY_ENTITY = {
  DOCUMENT: 'document',
  DEVICE: 'device',
  DEVICE_CREDENTIAL: 'device_credential',
} as const;

/**
 * Человеческие названия действий журнала. Неизвестное действие показываем как есть:
 * увидеть сырой код полезнее, чем спрятать событие за «прочее».
 */
const INVENTORY_HISTORY_ACTION_LABELS: Record<string, string> = {
  post: 'Проведение',
  reverse: 'Сторнирование',
  create: 'Создание',
  update: 'Изменение',
  delete: 'Удаление',
  wipe: 'Секрет затёрт',
  reveal: 'Просмотр секрета',
};

export function inventoryHistoryActionLabel(action: string): string {
  return INVENTORY_HISTORY_ACTION_LABELS[action] ?? action;
}

/**
 * Человеческие тексты предупреждений проведения.
 * Предупреждение — не отказ: документ уже проведён, поэтому формулировка описывает,
 * что стоит проверить, а не что сломалось.
 */
export function inventoryPostWarningMessage(warning: {
  code: string;
  active_cards?: number;
  stock?: string;
}): string {
  if (warning.code === 'inventory_device_cards_exceed_stock') {
    return `Карточек устройств заведено больше, чем позиций на остатке (${warning.active_cards ?? '?'} против ${warning.stock ?? '?'}). Документ проведён — проверьте справочник устройств: возможно, паспорт задвоен или не проведено списание.`;
  }

  return warning.code;
}

// ---------------------------------------------------------------------------
// Устройства
// ---------------------------------------------------------------------------

export const INVENTORY_DEVICES_PATH = '/devices';

export function inventoryDevicePath(id: number): string {
  return `${INVENTORY_DEVICES_PATH}/${id}`;
}

export function inventoryDeviceMovementsPath(id: number): string {
  return `${INVENTORY_DEVICES_PATH}/${id}/movements`;
}

/** Расход материалов В устройство: `{consumption, totals}`. */
export function inventoryDeviceConsumptionPath(id: number): string {
  return `${INVENTORY_DEVICES_PATH}/${id}/consumption`;
}

export function inventoryDeviceRepairsPath(id: number): string {
  return `${INVENTORY_DEVICES_PATH}/${id}/repairs`;
}

export function inventoryRepairPath(repairId: number): string {
  return `/repairs/${repairId}`;
}

export function inventoryDeviceCredentialsPath(id: number): string {
  return `${INVENTORY_DEVICES_PATH}/${id}/credentials`;
}

export function inventoryCredentialPath(credentialId: number): string {
  return `/credentials/${credentialId}`;
}

/**
 * Раскрытие секрета — единственная точка API, где логин и пароль покидают сервер.
 * Только ADMIN, ответ приходит с `Cache-Control: no-store`, каждый вызов пишется
 * в журнал просмотров. Значение хранить дольше показа нельзя.
 */
export function inventoryCredentialRevealPath(credentialId: number): string {
  return `/credentials/${credentialId}/reveal`;
}

/** Журнал просмотров кредов (только ADMIN). */
export const INVENTORY_CREDENTIAL_VIEW_LOG_PATH = '/credential-view-log';

/**
 * Префикс временного номера черновика (`Document::DRAFT_NUMBER_PREFIX` на бэкенде).
 *
 * ⚠ У черновика номер НЕ пустой: колонка `number` — `NOT NULL UNIQUE`, поэтому при создании
 * документ получает `ЧЕРН-<hex>`, а настоящий номер выдаёт счётчик при проведении.
 * Проверка `number ?? '— (черновик)'` поэтому не срабатывает никогда и показывает
 * пользователю сырой `ЧЕРН-a3f9c2b1e4d7`.
 */
const INVENTORY_DRAFT_NUMBER_PREFIX = 'ЧЕРН-';

/** Номер документа для показа человеку: временный номер черновика скрывается. */
export function inventoryDocumentNumberLabel(
  number: string | null | undefined,
  fallback = '— (черновик)',
): string {
  const value = (number ?? '').trim();
  if (value === '' || value.startsWith(INVENTORY_DRAFT_NUMBER_PREFIX)) {
    return fallback;
  }

  return value;
}

// ---------------------------------------------------------------------------
// Импорт выгрузок 1С (только ROLE_INVENTORY_ADMIN)
// ---------------------------------------------------------------------------

export const INVENTORY_IMPORT_PATH = '/import';

/** Батч со строками: `{batch, rows, pagination}`. */
export function inventoryImportBatchPath(batchId: number): string {
  return `${INVENTORY_IMPORT_PATH}/${batchId}`;
}

/** Ручной маппинг строки; ответ `{row, batch}` — счётчики батча пересчитаны. */
export function inventoryImportRowPath(batchId: number, rowId: number): string {
  return `${INVENTORY_IMPORT_PATH}/${batchId}/rows/${rowId}`;
}

/**
 * Сборка черновика из строк со статусом `ready`.
 * Повторный вызов создаёт НОВЫЙ черновик из доматченных строк, а не дописывает прежний:
 * тот мог быть уже проведён, а проведённый документ заморожен.
 */
export function inventoryImportApplyPath(batchId: number): string {
  return `${INVENTORY_IMPORT_PATH}/${batchId}/apply`;
}

// ---------------------------------------------------------------------------
// Сверка с 1С
// ---------------------------------------------------------------------------

export const INVENTORY_RECONCILIATIONS_PATH = '/reconciliations';

export function inventoryReconciliationPath(id: number): string {
  return `${INVENTORY_RECONCILIATIONS_PATH}/${id}`;
}

/** Решение по строке: `{resolution_status?, note?, nomenclature_id?}`; ответ `{line}`. */
export function inventoryReconciliationLinePath(id: number, lineId: number): string {
  return `${INVENTORY_RECONCILIATIONS_PATH}/${id}/lines/${lineId}`;
}

/**
 * Человеческие сообщения по кодам `SpaApiError`.
 * Тексты согласованы с владельцем: говорим, что делать, а не что сломалось.
 */
const INVENTORY_ERROR_MESSAGES: Record<string, string> = {
  inventory_not_found: 'Запись не найдена. Возможно, её удалили — обновите страницу.',
  inventory_name_required: 'Укажите название.',
  inventory_file_required: 'Нужен скан документа. Прикрепите файл и повторите проведение.',
  inventory_file_too_large: 'Файл больше 20 МБ. Уменьшите размер или отсканируйте с меньшим разрешением.',
  inventory_file_invalid_type: 'Допустимы только PDF, JPEG и PNG.',
  inventory_insufficient_stock: 'Не хватает остатка. Проверьте количество и склад-источник.',
  inventory_document_frozen:
    'Документ проведён и больше не редактируется. Исправление — только сторнированием.',
  inventory_document_invalid_status: 'Операция недоступна для текущего статуса документа.',
  inventory_document_invalid_lines:
    'Проверьте строки: у каждой нужны номенклатура, количество больше нуля и стороны движения.',
  inventory_document_requisites_required:
    'Заполните реквизиты документа: для прихода — номер, дату и поставщика, для списания — основание и причину.',
  inventory_device_not_supported: 'Привязка к карточке устройства пока недоступна.',
  inventory_import_duplicate_file:
    'Этот файл уже загружали. Выберите другой или откройте прошлую загрузку.',
  inventory_import_invalid_format:
    'Формат файла не распознан. Проверьте, что выбран правильный тип выгрузки.',
  inventory_reversal_would_go_negative:
    'Сторнирование увело бы остаток в минус: ТМЦ уже перемещены или списаны. Сначала отмените последующие документы.',
  inventory_access_denied_scope: 'Документ вне вашего контура ответственности.',
  inventory_consumable_only: 'Расходом проводится только номенклатура, помеченная как расходник.',
  inventory_credentials_key_missing:
    'На сервере не настроен ключ шифрования доступов. Обратитесь к администратору.',
  inventory_in_use: 'Запись используется в документах или остатках, поэтому её нельзя удалить.',
  inventory_invalid_payload: 'Некорректные данные запроса. Проверьте заполненные поля.',
  inventory_concurrent_retry:
    'Документ в этот момент проводит кто-то ещё. Повторите через несколько секунд.',
};

/**
 * Достаёт читаемое сообщение из ошибки API.
 *
 * Коды приходят строчными (`inventory_file_required`) — регистр не трогаем.
 * Неизвестный код отдаём как есть: показать код поддержке полезнее, чем спрятать ошибку
 * за обобщённым «что-то пошло не так».
 */
export function inventoryErrorMessage(
  error: unknown,
  fallback = 'Не удалось выполнить операцию',
): string {
  const raw = error instanceof Error ? error.message : typeof error === 'string' ? error : '';
  const code = raw.trim();
  if (code === '') {
    return fallback;
  }

  return INVENTORY_ERROR_MESSAGES[code] ?? code;
}
