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
