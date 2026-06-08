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

export function syncIncomingFromDetailResponse(
  dispatch: AppDispatch,
  response: IncomingDocumentDetailResponse,
) {
  dispatch(incomingDetailFetched(response));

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
  response: OutgoingDocumentDetailResponse,
) {
  dispatch(outgoingDetailFetched(response));
  dispatch(patchOutgoingListDocument({ document: response.document }));
}

export function syncOutgoingFromDocument(
  dispatch: AppDispatch,
  document: DocumentListItemDto,
  currentDetail: OutgoingDocumentDetailResponse | null,
) {
  dispatch(patchOutgoingListDocument({ document }));

  if (currentDetail?.document.id !== document.id) return;

  dispatch(
    outgoingDetailFetched({
      ...currentDetail,
      document: { ...currentDetail.document, ...document },
    }),
  );
}
