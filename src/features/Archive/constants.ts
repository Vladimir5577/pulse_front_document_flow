import type { ArchiveRole, ArchiveSort } from '@/types/features/archive';

export const ARCHIVE_SORTS: ReadonlyArray<{ value: ArchiveSort; label: string }> = [
  { value: '-created', label: 'Сначала новые по дате документа' },
  { value: 'created', label: 'Сначала старые по дате документа' },
  { value: '-added', label: 'Недавно добавленные' },
  { value: 'title', label: 'По названию' },
];

export const ARCHIVE_ROLES: ReadonlyArray<{ value: ArchiveRole; label: string }> = [
  { value: 'reader', label: 'Читатель' },
  { value: 'editor', label: 'Сотрудник' },
];

/** Совпадает с лимитом nginx/PHP документооборота. */
export const ARCHIVE_MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024;

export const ARCHIVE_UPLOAD_HINT =
  'PDF, сканы (JPEG, PNG, TIFF), не больше 50 МБ. Текст распознаётся автоматически — через минуту-другую документ найдётся поиском.';

/** Как часто спрашивать статус загрузок, пока они в обработке. */
export const ARCHIVE_UPLOAD_POLL_MS = 4000;
