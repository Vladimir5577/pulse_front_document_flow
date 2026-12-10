import type { DocumentOfficeTemplate } from '@/types/features/documentsFlow';

/** Бланк для «Из шаблона» по названию типа документа. */
export function resolveDocumentOfficeTemplate(
  documentTypeName: string | null | undefined,
): DocumentOfficeTemplate | undefined {
  if (documentTypeName === 'Приказ') return 'order';
  if (documentTypeName === 'Протокол') return 'protocol';
  if (documentTypeName === 'Распоряжение') return 'directive';
  if (documentTypeName === 'Решение') return 'decision';
  if (documentTypeName === 'Договор') return 'contract';
  if (documentTypeName === 'Письмо') return 'letter';
  if (documentTypeName === 'Служебная записка') return 'service-note';
  if (documentTypeName === 'Докладная записка') return 'report-note';
  return undefined;
}
