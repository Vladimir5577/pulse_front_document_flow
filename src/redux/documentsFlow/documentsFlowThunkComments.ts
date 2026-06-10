import { apiFetch } from '@/lib/api';
import { documentCommentsPath } from '@/features/DocumentsFlow/documentCommentUtils';
import type { DocumentCommentDto } from '@/types/features/documentsFlow';
import type { AppDispatch, RootState } from '../store';
import { fetchIncomingDocument, fetchOutgoingDocument } from './documentsFlowThunk';

function authHeaders(accessToken: string | null): HeadersInit {
  return { Authorization: `Bearer ${accessToken}` };
}

async function refreshDocumentDetail(
  dispatch: AppDispatch,
  documentId: number,
  direction: 'incoming' | 'outgoing',
): Promise<void> {
  if (direction === 'incoming') {
    await dispatch(fetchIncomingDocument(documentId));
    return;
  }

  await dispatch(fetchOutgoingDocument(documentId));
}

/** Создаёт комментарий — `POST /spa/api/documents-flow/documents/{id}/comments`. */
export const createDocumentComment = (
  documentId: number,
  body: string,
  files: File[],
  direction: 'incoming' | 'outgoing',
) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<DocumentCommentDto> => {
    const formData = new FormData();
    const trimmed = body.trim();
    if (trimmed) {
      formData.append('body', trimmed);
    }
    for (const file of files) {
      formData.append('files[]', file);
    }

    const accessToken = getState().auth.accessToken;

    const comment = await apiFetch<DocumentCommentDto>(documentCommentsPath(documentId), {
      method: 'POST',
      credentials: 'include',
      headers: authHeaders(accessToken),
      body: formData,
    });

    await refreshDocumentDetail(dispatch, documentId, direction);

    return comment;
  };

/** Редактирует комментарий — `PATCH /spa/api/documents-flow/documents/{id}/comments/{commentId}`. */
export const updateDocumentComment = (
  documentId: number,
  commentId: number,
  body: string,
  direction: 'incoming' | 'outgoing',
) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<DocumentCommentDto> => {
    const accessToken = getState().auth.accessToken;

    const comment = await apiFetch<DocumentCommentDto>(
      `${documentCommentsPath(documentId)}/${commentId}`,
      {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          ...authHeaders(accessToken),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ body: body.trim() }),
      },
    );

    await refreshDocumentDetail(dispatch, documentId, direction);

    return comment;
  };

/** Удаляет комментарий — `DELETE /spa/api/documents-flow/documents/{id}/comments/{commentId}`. */
export const deleteDocumentComment = (
  documentId: number,
  commentId: number,
  direction: 'incoming' | 'outgoing',
) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    const accessToken = getState().auth.accessToken;

    await apiFetch<void>(`${documentCommentsPath(documentId)}/${commentId}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: authHeaders(accessToken),
    });

    await refreshDocumentDetail(dispatch, documentId, direction);
  };
