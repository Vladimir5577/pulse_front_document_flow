import type { DocumentOfficeTemplate } from '@/types/features/documentsFlow';

/** Бланк для «Из шаблона» по названию типа документа. */
export function resolveDocumentOfficeTemplate(
  documentTypeName: string | null | undefined,
): DocumentOfficeTemplate | undefined {
  if (documentTypeName === 'Приказ') return 'order';
  if (documentTypeName === 'Протокол') return 'protocol';
  return undefined;
}
