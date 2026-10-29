import type { FileGroupFileItem } from './api';

/** Офисные форматы открываются в OnlyOffice, остальные — только скачиваются. */
export const OFFICE_EXT = new Set(['docx', 'xlsx', 'pptx', 'pdf']);
export const IMAGE_EXT = new Set(['jpg', 'jpeg', 'png', 'gif', 'webp']);

/** Серверный лимит `FileGroupStorage::MAX_BYTES`; больше — не отправляем. */
export const MAX_FILE_BYTES = 10 * 1024 * 1024;

export const ACCEPTED_EXTENSIONS =
  '.docx,.xlsx,.pptx,.pdf,.jpg,.jpeg,.png,.gif,.webp,.txt,.csv,.zip,.rar,.7z,.doc,.xls,.ppt';

export function fileExt(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot === -1 ? '' : name.slice(dot + 1).toLowerCase();
}

export function isOfficeFile(name: string): boolean {
  return OFFICE_EXT.has(fileExt(name));
}

export function isImageFile(name: string): boolean {
  return IMAGE_EXT.has(fileExt(name));
}

export function formatFileSize(size: number): string {
  if (size < 1024) return `${size} Б`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} КБ`;
  return `${(size / (1024 * 1024)).toFixed(1)} МБ`;
}

/** Что произойдёт по клику: подпись кнопки в строке файла. */
export function fileActionLabel(file: FileGroupFileItem): string {
  if (isImageFile(file.name)) return 'Просмотреть';
  if (!isOfficeFile(file.name)) return 'Скачать';
  return file.canWrite ? 'Редактировать' : 'Открыть';
}

/** Вторая строка строки файла: размер, права записи, кто может править. */
export function fileMetaLine(file: FileGroupFileItem): string {
  const parts = [formatFileSize(file.size)];
  if (isOfficeFile(file.name)) {
    parts.push(file.canWrite ? 'можно править' : 'только просмотр');
  }
  if (isOfficeFile(file.name) && file.writers.length > 0) {
    parts.push(`пишут: ${file.writers.map((writer) => writer.fullName).join(', ')}`);
  }
  return parts.join(' · ');
}

export function plural(count: number, one: string, few: string, many: string): string {
  const n = Math.abs(count) % 100;
  const n1 = n % 10;
  if (n > 10 && n < 20) return many;
  if (n1 === 1) return one;
  if (n1 >= 2 && n1 <= 4) return few;
  return many;
}

export function membersLabel(count: number): string {
  return `${count} ${plural(count, 'участник', 'участника', 'участников')}`;
}

export function foldersLabel(count: number): string {
  return `${count} ${plural(count, 'папка', 'папки', 'папок')}`;
}

export function filesLabel(count: number): string {
  return `${count} ${plural(count, 'файл', 'файла', 'файлов')}`;
}
