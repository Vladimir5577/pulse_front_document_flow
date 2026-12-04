import { apiFetch } from '@/lib/api';
import { store } from '@/redux/store';

export type OfficeFile = {
  id: number;
  name: string;
  size: number;
  createdAt: string;
};

export type OfficeDeskData = {
  groupId: number;
  files: OfficeFile[];
};

export type OfficeFormat = 'docx' | 'xlsx' | 'pptx';

function authHeaders(json = false): HeadersInit {
  const accessToken = store.getState().auth.accessToken;
  return {
    Authorization: `Bearer ${accessToken ?? ''}`,
    ...(json ? { 'Content-Type': 'application/json' } : {}),
  };
}

export async function fetchOffice(): Promise<OfficeDeskData> {
  return apiFetch<OfficeDeskData>('/spa/api/office', {
    cache: 'no-store',
    credentials: 'include',
    headers: authHeaders(),
  });
}

export async function createOfficeFile(name: string, format: OfficeFormat): Promise<{ groupId: number; file: OfficeFile }> {
  return apiFetch<{ groupId: number; file: OfficeFile }>('/spa/api/office/files', {
    method: 'POST',
    cache: 'no-store',
    credentials: 'include',
    headers: authHeaders(true),
    body: JSON.stringify({ name, format }),
  });
}
