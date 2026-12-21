import { apiFetch } from '@/lib/api';
import { documentsFlowUrl } from '@/features/DocumentsFlow/documentsFlowApi';
import type {
  DocumentAttachmentDto,
  DocumentFileEditorOpen,
  DocumentFileNameAvailabilityDto,
  DocumentFileSignatureDto,
  DocumentOfficeTemplate,
} from '@/types/features/documentsFlow';
import type { AppDispatch, RootState } from '../store';

type UploadAttachmentsOptions = {
  isCustomErrorHandler?: boolean;
};

function authHeaders(accessToken: string | null): Record<string, string> {
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
}

function outgoingAttachmentsPath(documentId: number): string {
  return documentsFlowUrl(`/outgoing/${documentId}/attachments`);
}

function outgoingAttachmentPath(documentId: number, attachmentId: number): string {
  return documentsFlowUrl(`/outgoing/${documentId}/attachments/${attachmentId}`);
}

function signaturesPath(documentId: number, attachmentId: number): string {
  return documentsFlowUrl(`/outgoing/${documentId}/attachments/${attachmentId}/signatures`);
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

export const renameOutgoingDocumentAttachment = (
  documentId: number,
  attachmentId: number,
  filename: string,
) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<DocumentAttachmentDto> =>
    apiFetch<DocumentAttachmentDto>(outgoingAttachmentPath(documentId, attachmentId), {
      method: 'PATCH',
      credentials: 'include',
      headers: {
        ...authHeaders(getState().auth.accessToken),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ filename }),
    });

export const checkOutgoingDocumentFileName = (
  documentId: number,
  attachmentId: number,
  filename: string,
) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<DocumentFileNameAvailabilityDto> =>
    apiFetch<DocumentFileNameAvailabilityDto>(
      documentsFlowUrl(
        `/outgoing/${documentId}/attachments/${attachmentId}/name`,
        new URLSearchParams({ filename }),
      ),
      {
        credentials: 'include',
        headers: authHeaders(getState().auth.accessToken),
      },
    );

export const deleteOutgoingDocumentAttachment = (documentId: number, attachmentId: number) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    await apiFetch<void>(outgoingAttachmentPath(documentId, attachmentId), {
      method: 'DELETE',
      credentials: 'include',
      headers: authHeaders(getState().auth.accessToken),
    });
  };

export const fetchAttachmentSignatures = (documentId: number, attachmentId: number) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<DocumentFileSignatureDto[]> =>
    apiFetch<DocumentFileSignatureDto[]>(signaturesPath(documentId, attachmentId), {
      credentials: 'include',
      headers: authHeaders(getState().auth.accessToken),
    });

/** Пароль учётки перед штампом. 204 — верный. */
export const confirmAttachmentSignPassword = (
  documentId: number,
  attachmentId: number,
  password: string,
) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<void> =>
    apiFetch<void>(`${signaturesPath(documentId, attachmentId)}/password`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        ...authHeaders(getState().auth.accessToken),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ password }),
    });

/** x, y — центр штампа в долях страницы от верхнего левого угла. */
export const signAttachment = (
  documentId: number,
  attachmentId: number,
  place: { page: number; x: number; y: number; password: string },
) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<DocumentFileSignatureDto[]> =>
    apiFetch<DocumentFileSignatureDto[]>(signaturesPath(documentId, attachmentId), {
      method: 'POST',
      credentials: 'include',
      headers: {
        ...authHeaders(getState().auth.accessToken),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(place),
    });

/** docx → новое PDF-вложение рядом. */
export const convertAttachmentToPdf = (documentId: number, attachmentId: number) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<DocumentAttachmentDto> =>
    apiFetch<DocumentAttachmentDto>(
      documentsFlowUrl(`/outgoing/${documentId}/attachments/${attachmentId}/pdf`),
      {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders(getState().auth.accessToken),
      },
    );
