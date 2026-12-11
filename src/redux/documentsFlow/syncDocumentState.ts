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

export function syncIncomingFromDetailResponse(
  dispatch: AppDispatch,
  response: IncomingDocumentDetailResponse,
  options: { syncDetail?: boolean } = {},
) {
  if (options.syncDetail !== false) {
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
) {
  const prepared = prepareOutgoingDetailResponse(response, currentDetail);
  dispatch(outgoingDetailFetched(prepared));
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
          permissions: document.isPublished
            ? { ...currentDetail.permissions, canPublish: false }
            : currentDetail.permissions,
        },
        currentDetail,
      ),
    ),
  );
}
