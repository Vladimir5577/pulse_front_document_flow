import type {
  DocumentStatusChoiceDto,
  OutgoingDocumentDetailResponse,
} from '@/types/features/documentsFlow';

export const DEFAULT_OUTGOING_DOCUMENT_STATUSES: DocumentStatusChoiceDto[] = [
  { value: 'NEW', label: 'Новый' },
  { value: 'DRAFT', label: 'Черновик' },
];

/** Сырой ответ API: новый массив или legacy `statusChoices`. */
export type OutgoingDocumentDetailRaw = Omit<
  OutgoingDocumentDetailResponse,
  'allowedDocumentStatuses'
> & {
  allowedDocumentStatuses?: DocumentStatusChoiceDto[];
  statusChoices?: Record<string, string>;
};

export function extractOutgoingDocumentStatusesFromRaw(
  raw: Pick<OutgoingDocumentDetailRaw, 'allowedDocumentStatuses' | 'statusChoices'>,
): DocumentStatusChoiceDto[] | null {
  if (raw.allowedDocumentStatuses?.length) {
    return raw.allowedDocumentStatuses;
  }

  if (raw.statusChoices && Object.keys(raw.statusChoices).length > 0) {
    return Object.entries(raw.statusChoices).map(([value, label]) => ({ value, label }));
  }

  return null;
}

export function prepareOutgoingDetailResponse(
  raw: OutgoingDocumentDetailRaw,
  currentDetail: OutgoingDocumentDetailResponse | null,
): OutgoingDocumentDetailResponse {
  const { statusChoices: _legacy, allowedDocumentStatuses: _rawStatuses, ...rest } = raw;

  const allowedDocumentStatuses =
    extractOutgoingDocumentStatusesFromRaw(raw) ??
    currentDetail?.allowedDocumentStatuses ??
    DEFAULT_OUTGOING_DOCUMENT_STATUSES;

  return {
    ...rest,
    allowedDocumentStatuses,
  };
}
