import { apiFetch } from '@/lib/api';
import { documentsFlowUrl } from '@/features/DocumentsFlow/documentsFlowApi';
import type {
  DocumentFlowDirection,
  DocumentRecipientHistoryResponse,
} from '@/types/features/documentsFlow';
import type { AppDispatch, RootState } from '../store';
import {
  documentHistoryFetch,
  documentHistoryFetched,
  documentHistoryFetchError,
} from './documentsFlowSlice';

function authHeaders(accessToken: string | null): HeadersInit {
  return { Authorization: `Bearer ${accessToken}` };
}

function recipientHistoryPath(
  direction: DocumentFlowDirection,
  documentId: number,
  userId: number,
): string {
  return documentsFlowUrl(`/${direction}/${documentId}/recipients/${userId}/history`);
}

/** Загружает историю статусов получателя документа. */
export const fetchDocumentRecipientHistory = (
  direction: DocumentFlowDirection,
  documentId: number,
  userId: number,
) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(documentHistoryFetch());
      const accessToken = getState().auth.accessToken;
      const data = await apiFetch<DocumentRecipientHistoryResponse>(
        recipientHistoryPath(direction, documentId, userId),
        {
          method: 'GET',
          credentials: 'include',
          headers: authHeaders(accessToken),
        },
      );
      dispatch(documentHistoryFetched(data));
      return data;
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'An unknown error occurred';
      dispatch(documentHistoryFetchError(message));
      throw e;
    }
  };
