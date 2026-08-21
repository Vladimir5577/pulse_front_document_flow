import { downloadAuthedFile } from '@/lib/download';
import type { CitizenAppealDetail, CitizenAppealFile } from '@/types/features/citizenAppeals';

import { CITIZEN_APPEAL_CITY_CHOICES, CITIZEN_APPEAL_STATUS_CHOICES, CITIZEN_APPEAL_TYPE_CHOICES } from './constants';

/** Минимальная ширина панели обращения (% от группы Resizable). */
export const CITIZEN_APPEAL_DETAIL_MIN_SIZE = 30;

export const CITIZEN_APPEAL_DETAIL_DEFAULT_SIZE_LG = 50;
export const CITIZEN_APPEAL_DETAIL_DEFAULT_SIZE_XL = 50;
export const CITIZEN_APPEAL_DETAIL_MAX_SIZE_LG = 80;
export const CITIZEN_APPEAL_DETAIL_MAX_SIZE_XL = 80;

export const CITIZEN_APPEAL_RESIZABLE_AUTO_SAVE_ID = 'citizen-appeals:detail';
export const CITIZEN_APPEAL_LIST_PANEL_ID = 'citizen-appeals-list';
export const CITIZEN_APPEAL_DETAIL_PANEL_ID = 'citizen-appeals-detail';

export function getCitizenAppealStatusColor(
  status: string,
): 'accent' | 'warning' | 'success' | 'danger' {
  switch (status) {
    case 'new':
      return 'danger';
    case 'in_progress':
      return 'warning';
    case 'done':
      return 'success';
    default:
      return 'accent';
  }
}

export function getCitizenAppealStatusLabel(status: string): string {
  return CITIZEN_APPEAL_STATUS_CHOICES.find((c) => c.value === status)?.label ?? status;
}

/** Инициалы заявителя для аватара: «Иванов Иван Иванович» → «ИИ». */
export function getCitizenAppealInitials(fio: string): string {
  const parts = fio.trim().split(/\s+/).filter(Boolean);

  if (parts.length === 0) {
    return '?';
  }

  return parts
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
}

/** В списке/карточке city приходит кодом; лейбл бэкенд не отдаёт. */
export function getCitizenAppealCityLabel(city: string): string {
  return CITIZEN_APPEAL_CITY_CHOICES.find((c) => c.value === city)?.label ?? city;
}

/**
 * Лейбл типа обращения. Бэкенд для части типов отдаёт сырой код
 * (например, «complaint»), поэтому сначала ищем русский лейбл по коду,
 * и только если кода нет в справочнике — показываем label из API.
 */
export function getCitizenAppealTypeLabel(appeal: {
  appealType: string;
  appealTypeLabel: string;
}): string {
  return (
    CITIZEN_APPEAL_TYPE_CHOICES.find((c) => c.value === appeal.appealType)
      ?.label ?? appeal.appealTypeLabel
  );
}

export function buildCitizenAppealCopyText(appeal: CitizenAppealDetail): string {
  const lines = [
    `Обращение ${appeal.publicId}`,
    '----------------',
    `ФИО: ${appeal.fio}`,
    `Телефон: ${appeal.phone ?? '—'}`,
    `Email: ${appeal.email ?? '—'}`,
    `Тип: ${getCitizenAppealTypeLabel(appeal)}`,
    `Город: ${getCitizenAppealCityLabel(appeal.city)}`,
    `Адрес: ${appeal.address}`,
    `Дата подачи: ${new Date(appeal.createdAt).toLocaleString('ru-RU')}`,
  ];

  if (appeal.message) {
    lines.push('', 'Текст обращения:', '------------------', appeal.message);
  }

  return lines.join('\n');
}

export async function downloadCitizenAppealFile(file: CitizenAppealFile): Promise<void> {
  await downloadAuthedFile(`${file.url}?download=1`, file.originalName);
}
