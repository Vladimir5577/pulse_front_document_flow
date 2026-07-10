import { apiFetch } from '@/lib/api';
import { store } from '@/redux/store';
import type { CitizenAppealFile } from '@/types/features/citizenAppeals';

async function fetchCitizenAppealFileBlob(url: string): Promise<Blob> {
  const accessToken = store.getState().auth.accessToken;

  return apiFetch<Blob>(url, {
    credentials: 'include',
    headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
    responseType: 'blob',
  });
}

export async function downloadCitizenAppealFile(file: CitizenAppealFile): Promise<void> {
  const blob = await fetchCitizenAppealFileBlob(file.downloadUrl);
  const url = URL.createObjectURL(blob);

  try {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = file.originalName;
    anchor.rel = 'noopener';
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function openCitizenAppealFileInNewTab(file: CitizenAppealFile): Promise<void> {
  const blob = await fetchCitizenAppealFileBlob(file.viewUrl);
  const url = URL.createObjectURL(blob);
  window.open(url, '_blank', 'noopener,noreferrer');
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export async function loadCitizenAppealImageBlobUrl(file: CitizenAppealFile): Promise<string> {
  const blob = await fetchCitizenAppealFileBlob(file.viewUrl);
  return URL.createObjectURL(blob);
}

export async function downloadCitizenAppealPdf(appealId: number, publicId: string): Promise<void> {
  const blob = await fetchCitizenAppealFileBlob(`/spa/api/citizen-appeals/${appealId}/pdf`);
  const url = URL.createObjectURL(blob);

  try {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `appeal-${publicId}.pdf`;
    anchor.rel = 'noopener';
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  } finally {
    URL.revokeObjectURL(url);
  }
}
