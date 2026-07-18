import type {
  DocumentStatusChoiceDto,
  OutgoingDocumentDetailResponse,
} from '@/types/features/documentsFlow';

export const DEFAULT_OUTGOING_DOCUMENT_STATUSES: DocumentStatusChoiceDto[] = [
  { value: 'NEW', label: 'Новый' },
  { value: 'DRAFT', label: 'Черновик' },
];

const DOCUMENT_CREATION_STATUS_ORDER = ['NEW', 'DRAFT'] as const;

export function sortDocumentCreationStatuses(
  statuses: DocumentStatusChoiceDto[],
): DocumentStatusChoiceDto[] {
  const order = new Map<string, number>(
    DOCUMENT_CREATION_STATUS_ORDER.map((value, index) => [value, index]),
  );

  return [...statuses].sort((a, b) => {
    const left = order.get(a.value) ?? Number.MAX_SAFE_INTEGER;
    const right = order.get(b.value) ?? Number.MAX_SAFE_INTEGER;
    return left - right;
  });
}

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

  const allowedDocumentStatuses = sortDocumentCreationStatuses(
    extractOutgoingDocumentStatusesFromRaw(raw) ??
      currentDetail?.allowedDocumentStatuses ??
      DEFAULT_OUTGOING_DOCUMENT_STATUSES,
  );

  return {
    ...rest,
    // Ответы PATCH/PUT могут не включать файлы и комментарии — не затираем их.
    files: rest.files ?? currentDetail?.files ?? [],
    comments: rest.comments ?? currentDetail?.comments ?? [],
    allowedDocumentStatuses,
  };
}
