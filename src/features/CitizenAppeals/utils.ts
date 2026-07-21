import type { CitizenAppealDetail } from '@/types/features/citizenAppeals';

import { CITIZEN_APPEAL_CITY_CHOICES } from './constants';

export function getCitizenAppealStatusColor(status: string): 'default' | 'warning' | 'success' {
  switch (status) {
    case 'in_progress':
      return 'warning';
    case 'done':
      return 'success';
    default:
      return 'default';
  }
}

/** В списке/карточке city приходит кодом; лейбл бэкенд не отдаёт. */
export function getCitizenAppealCityLabel(city: string): string {
  return CITIZEN_APPEAL_CITY_CHOICES.find((c) => c.value === city)?.label ?? city;
}

export function buildCitizenAppealCopyText(appeal: CitizenAppealDetail): string {
  const lines = [
    `Обращение ${appeal.publicId}`,
    '----------------',
    `ФИО: ${appeal.fio}`,
    `Телефон: ${appeal.phone ?? '—'}`,
    `Email: ${appeal.email ?? '—'}`,
    `Тип: ${appeal.appealTypeLabel}`,
    `Город: ${getCitizenAppealCityLabel(appeal.city)}`,
    `Адрес: ${appeal.address}`,
    `Дата подачи: ${new Date(appeal.createdAt).toLocaleString('ru-RU')}`,
  ];

  if (appeal.message) {
    lines.push('', 'Текст обращения:', '------------------', appeal.message);
  }

  return lines.join('\n');
}

export function getFileExtension(filename: string): string {
  const parts = filename.split('.');
  return parts.length > 1 ? parts[parts.length - 1].toLowerCase() : '';
}
