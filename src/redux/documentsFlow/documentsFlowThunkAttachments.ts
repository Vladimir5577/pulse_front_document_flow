import { apiFetch } from '@/lib/api';
import { documentsFlowUrl } from '@/features/DocumentsFlow/documentsFlowApi';
import type { DocumentAttachmentDto } from '@/types/features/documentsFlow';
import type { AppDispatch, RootState } from '../store';

function authHeaders(accessToken: string | null): HeadersInit {
  return { Authorization: `Bearer ${accessToken}` };
}

function outgoingAttachmentsPath(documentId: number): string {
  return documentsFlowUrl(`/outgoing/${documentId}/attachments`);
}

/** Загружает одно вложение — `POST /spa/api/documents-flow/outgoing/{id}/attachments`. */
export const uploadOutgoingDocumentAttachment = (documentId: number, file: File) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<DocumentAttachmentDto> => {
    const formData = new FormData();
    formData.append('file', file);

    const accessToken = getState().auth.accessToken;

    return apiFetch<DocumentAttachmentDto>(outgoingAttachmentsPath(documentId), {
      method: 'POST',
      credentials: 'include',
      headers: authHeaders(accessToken),
      body: formData,
    });
  };

/** Загружает несколько вложений последовательно после создания документа. */
export const uploadOutgoingDocumentAttachments = (documentId: number, files: File[]) =>
  async (dispatch: AppDispatch): Promise<DocumentAttachmentDto[]> => {
    const uploaded: DocumentAttachmentDto[] = [];

    for (const file of files) {
      uploaded.push(await dispatch(uploadOutgoingDocumentAttachment(documentId, file)));
    }

    return uploaded;
  };
