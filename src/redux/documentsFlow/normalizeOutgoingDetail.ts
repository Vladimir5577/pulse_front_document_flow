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

/**
 * Сырой ответ API.
 * GET detail отдаёт files/comments и статусы (`statusChoices` с бэка или `allowedDocumentStatuses`).
 * PUT /recipients статусы и вложения не присылает.
 */
export type OutgoingDocumentDetailRaw = Omit<
  OutgoingDocumentDetailResponse,
  'allowedDocumentStatuses' | 'files' | 'comments'
> & {
  allowedDocumentStatuses?: DocumentStatusChoiceDto[];
  statusChoices?: Record<string, string>;
  files?: OutgoingDocumentDetailResponse['files'];
  comments?: OutgoingDocumentDetailResponse['comments'];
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

  // PUT участников не содержит вложений: без этого карточка затирает уже открытые файлы.
  const previous =
    currentDetail != null && currentDetail.document.id === raw.document.id ? currentDetail : null;

  return {
    ...rest,
    files: raw.files ?? previous?.files ?? [],
    comments: raw.comments ?? previous?.comments ?? [],
    allowedDocumentStatuses,
  };
}
