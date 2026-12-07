import { apiFetch } from '@/lib/api';
import { store } from '@/redux/store';
import type {
  DocumentAttachmentDto,
  DocumentFileNameAvailabilityDto,
  DocumentFileSignatureDto,
} from '@/types/features/documentsFlow';
import { documentsFlowUrl } from './documentsFlowApi';

export function outgoingAttachmentDownloadPath(
  documentId: number,
  attachmentId: number,
  inline = false,
): string {
  const query = inline ? '?inline=1' : '';
  return documentsFlowUrl(`/outgoing/${documentId}/attachments/${attachmentId}/download${query}`);
}

function outgoingAttachmentPath(documentId: number, attachmentId: number): string {
  return documentsFlowUrl(`/outgoing/${documentId}/attachments/${attachmentId}`);
}

export async function downloadOutgoingDocumentAttachment(
  documentId: number,
  attachment: DocumentAttachmentDto,
): Promise<void> {
  const accessToken = store.getState().auth.accessToken;

  const blob = await apiFetch<Blob>(outgoingAttachmentDownloadPath(documentId, attachment.id), {
    credentials: 'include',
    headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
    responseType: 'blob',
  });

  const url = URL.createObjectURL(blob);
  try {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = attachment.filename;
    anchor.rel = 'noopener';
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function renameOutgoingDocumentAttachment(
  documentId: number,
  attachmentId: number,
  filename: string,
): Promise<DocumentAttachmentDto> {
  return apiFetch<DocumentAttachmentDto>(outgoingAttachmentPath(documentId, attachmentId), {
    method: 'PATCH',
    credentials: 'include',
    headers: { ...authHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ filename }),
  });
}

export function checkOutgoingDocumentFileName(
  documentId: number,
  attachmentId: number,
  filename: string,
): Promise<DocumentFileNameAvailabilityDto> {
  return apiFetch<DocumentFileNameAvailabilityDto>(
    documentsFlowUrl(
      `/outgoing/${documentId}/attachments/${attachmentId}/name`,
      new URLSearchParams({ filename }),
    ),
    {
      credentials: 'include',
      headers: authHeaders(),
    },
  );
}

export async function deleteOutgoingDocumentAttachment(
  documentId: number,
  attachmentId: number,
): Promise<void> {
  const accessToken = store.getState().auth.accessToken;

  await apiFetch<void>(outgoingAttachmentPath(documentId, attachmentId), {
    method: 'DELETE',
    credentials: 'include',
    headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
  });
}

function authHeaders(): Record<string, string> {
  const accessToken = store.getState().auth.accessToken;
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
}

/** PDF со штампами; собирается на бэке при каждом запросе. */
export function signedAttachmentPath(documentId: number, attachmentId: number, inline = false): string {
  const query = inline ? '?inline=1' : '';
  return documentsFlowUrl(`/outgoing/${documentId}/attachments/${attachmentId}/signed${query}`);
}

function signaturesPath(documentId: number, attachmentId: number): string {
  return documentsFlowUrl(`/outgoing/${documentId}/attachments/${attachmentId}/signatures`);
}

export function fetchAttachmentSignatures(
  documentId: number,
  attachmentId: number,
): Promise<DocumentFileSignatureDto[]> {
  return apiFetch<DocumentFileSignatureDto[]>(signaturesPath(documentId, attachmentId), {
    credentials: 'include',
    headers: authHeaders(),
  });
}

/** Пароль учётки перед штампом. 204 — верный. */
export function confirmAttachmentSignPassword(
  documentId: number,
  attachmentId: number,
  password: string,
): Promise<void> {
  return apiFetch<void>(`${signaturesPath(documentId, attachmentId)}/password`, {
    method: 'POST',
    credentials: 'include',
    headers: { ...authHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
}

/** x, y — центр штампа в долях страницы от верхнего левого угла. */
export function signAttachment(
  documentId: number,
  attachmentId: number,
  place: { page: number; x: number; y: number; password: string },
): Promise<DocumentFileSignatureDto[]> {
  return apiFetch<DocumentFileSignatureDto[]>(signaturesPath(documentId, attachmentId), {
    method: 'POST',
    credentials: 'include',
    headers: { ...authHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify(place),
  });
}

/** docx → новое PDF-вложение рядом. */
export function convertAttachmentToPdf(
  documentId: number,
  attachmentId: number,
): Promise<DocumentAttachmentDto> {
  return apiFetch<DocumentAttachmentDto>(
    documentsFlowUrl(`/outgoing/${documentId}/attachments/${attachmentId}/pdf`),
    { method: 'POST', credentials: 'include', headers: authHeaders() },
  );
}
