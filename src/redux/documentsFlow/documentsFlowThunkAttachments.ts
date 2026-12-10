import { apiFetch } from '@/lib/api';
import { documentsFlowUrl } from '@/features/DocumentsFlow/documentsFlowApi';
import type { DocumentAttachmentDto, DocumentFileEditorOpen, DocumentOfficeTemplate } from '@/types/features/documentsFlow';
import type { AppDispatch, RootState } from '../store';

type UploadAttachmentsOptions = {
  isCustomErrorHandler?: boolean;
};

function authHeaders(accessToken: string | null): HeadersInit {
  return { Authorization: `Bearer ${accessToken}` };
}

function outgoingAttachmentsPath(documentId: number): string {
  return documentsFlowUrl(`/outgoing/${documentId}/attachments`);
}

/** Загружает одно вложение — `POST /spa/api/documents-flow/outgoing/{id}/attachments`. */
export const uploadOutgoingDocumentAttachment = (
  documentId: number,
  file: File,
  options?: UploadAttachmentsOptions,
) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<DocumentAttachmentDto> => {
    const formData = new FormData();
    formData.append('file', file);

    const accessToken = getState().auth.accessToken;

    return apiFetch<DocumentAttachmentDto>(outgoingAttachmentsPath(documentId), {
      method: 'POST',
      credentials: 'include',
      headers: authHeaders(accessToken),
      body: formData,
      isCustomErrorHandler: options?.isCustomErrorHandler,
    });
  };

/** Загружает несколько вложений последовательно после создания документа. */
export const uploadOutgoingDocumentAttachments = (
  documentId: number,
  files: File[],
  options?: UploadAttachmentsOptions,
) =>
  async (dispatch: AppDispatch): Promise<DocumentAttachmentDto[]> => {
    const uploaded: DocumentAttachmentDto[] = [];

    for (const file of files) {
      uploaded.push(await dispatch(uploadOutgoingDocumentAttachment(documentId, file, options)));
    }

    return uploaded;
  };

/** Пустой docx, xlsx, pptx или pdf у черновика. `template` — бланк: order, protocol, directive, decision, contract, letter, service-note, report-note. `POST /spa/api/documents-flow/outgoing/{id}/office-file`. */
export const createOutgoingOfficeFile = (
  documentId: number,
  format: 'docx' | 'xlsx' | 'pptx' | 'pdf',
  template?: DocumentOfficeTemplate,
  autofill?: boolean,
) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<DocumentAttachmentDto> =>
    apiFetch<DocumentAttachmentDto>(documentsFlowUrl(`/outgoing/${documentId}/office-file`), {
      method: 'POST',
      credentials: 'include',
      headers: {
        ...authHeaders(getState().auth.accessToken),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(template ? { format, template, autofill: autofill ?? true } : { format }),
    });

const documentFileEditorPath = (documentId: number, fileId: number) =>
  documentsFlowUrl(`/outgoing/${documentId}/attachments/${fileId}/editor`);

export const openDocumentFileEditor = (documentId: number, fileId: number, refresh = false) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<DocumentFileEditorOpen> =>
    apiFetch<DocumentFileEditorOpen>(documentFileEditorPath(documentId, fileId), {
      method: 'POST',
      credentials: 'include',
      headers: {
        ...authHeaders(getState().auth.accessToken),
        ...(refresh ? { 'Content-Type': 'application/json' } : {}),
      },
      body: refresh ? JSON.stringify({ refresh: true }) : undefined,
    });

export const fetchDocumentFileEditorStatus = (documentId: number, fileId: number, saveId: string) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<{ saveAck: boolean }> =>
    apiFetch<{ saveAck: boolean }>(
      `${documentFileEditorPath(documentId, fileId)}?saveId=${encodeURIComponent(saveId)}`,
      {
        credentials: 'include',
        headers: authHeaders(getState().auth.accessToken),
      },
    );

export const saveDocumentFileEditor = (
  documentId: number,
  fileId: number,
  session: Pick<DocumentFileEditorOpen, 'token' | 'mode' | 'config'>,
) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<{ saveId: string; saveAck: boolean }> =>
    apiFetch<{ saveId: string; saveAck: boolean }>(`${documentFileEditorPath(documentId, fileId)}/save`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        ...authHeaders(getState().auth.accessToken),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        key: session.config.document.key,
        mode: session.mode,
        token: session.token,
      }),
    });
