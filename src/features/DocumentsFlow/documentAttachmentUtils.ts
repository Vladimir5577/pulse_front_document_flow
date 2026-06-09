import { apiFetch } from '@/lib/api';
import { store } from '@/redux/store';
import type { DocumentAttachmentDto } from '@/types/features/documentsFlow';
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
