import type {
  DocumentListItemDto,
  IncomingDocumentDetailResponse,
  OutgoingDocumentDetailResponse,
} from '@/types/features/documentsFlow';
import type { AppDispatch } from '../store';
import {
  incomingDetailFetched,
  outgoingDetailFetched,
  patchIncomingListRecipientStatus,
  patchOutgoingListDocument,
} from './documentsFlowSlice';
import {
  type OutgoingDocumentDetailRaw,
  prepareOutgoingDetailResponse,
} from './normalizeOutgoingDetail';

/**
 * @param selectedDocumentId — какой документ открыт в панели. Если передан и не
 *   совпадает с ответом, карточка не перезаписывается (FE-29): строка списка
 *   обновляется всегда, панель — только по выбранному документу.
 */
export function syncIncomingFromDetailResponse(
  dispatch: AppDispatch,
  response: IncomingDocumentDetailResponse,
  selectedDocumentId?: number | null,
) {
  if (selectedDocumentId === undefined || selectedDocumentId === response.document.id) {
    dispatch(incomingDetailFetched(response));
  }

  const userRecipient = response.userRecipient;
  if (!userRecipient) return;

  dispatch(
    patchIncomingListRecipientStatus({
      documentId: response.document.id,
      recipientStatus: userRecipient.status,
      recipientStatusLabel: userRecipient.statusLabel,
      document: response.document,
    }),
  );
}

export function syncOutgoingFromDetailResponse(
  dispatch: AppDispatch,
  response: OutgoingDocumentDetailRaw,
  currentDetail: OutgoingDocumentDetailResponse | null = null,
  selectedDocumentId?: number | null,
) {
  const prepared = prepareOutgoingDetailResponse(response, currentDetail);
  if (selectedDocumentId === undefined || selectedDocumentId === prepared.document.id) {
    dispatch(outgoingDetailFetched(prepared));
  }
  dispatch(patchOutgoingListDocument({ document: prepared.document }));
}

export function syncOutgoingFromDocument(
  dispatch: AppDispatch,
  document: DocumentListItemDto,
  currentDetail: OutgoingDocumentDetailResponse | null,
) {
  dispatch(patchOutgoingListDocument({ document }));

  if (currentDetail?.document.id !== document.id) return;

  dispatch(
    outgoingDetailFetched(
      prepareOutgoingDetailResponse(
        {
          ...currentDetail,
          document: { ...currentDetail.document, ...document },
        },
        currentDetail,
      ),
    ),
  );
}
