import type { CitizenAppealDetail } from '@/types/features/citizenAppeals';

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

export function buildCitizenAppealCopyText(appeal: CitizenAppealDetail): string {
  const lines = [
    `Обращение ${appeal.publicId}`,
    '----------------',
    `ФИО: ${appeal.fio}`,
    `Телефон: ${appeal.phone ?? '—'}`,
    `Email: ${appeal.email ?? '—'}`,
    `Тип: ${appeal.appealType.label}`,
    `Город: ${appeal.city.label}`,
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
