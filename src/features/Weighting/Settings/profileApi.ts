import { apiFetch } from '@/lib/api';
import { store } from '@/redux/store';
import type {
  WeighingAgentSettings,
  WeighingSettingsProfile,
  WeighingSettingsValues,
} from '@/types/features/weighing';

const BASE = '/spa/api/weighing';

function authHeaders(): Record<string, string> {
  const token = store.getState().auth.accessToken;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function fetchSettingsProfiles(): Promise<WeighingSettingsProfile[]> {
  const response = await apiFetch<{ items: WeighingSettingsProfile[] }>(
    `${BASE}/settings/profiles`,
    { method: 'GET', credentials: 'include', headers: authHeaders() },
  );
  return response.items;
}

export async function saveSettingsDraft(
  scope: string,
  values: WeighingSettingsValues,
): Promise<WeighingSettingsProfile> {
  return apiFetch<WeighingSettingsProfile>(`${BASE}/settings/profiles/${scope}`, {
    method: 'PUT',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify({ values }),
  });
}

export async function applySettingsProfile(scope: string): Promise<WeighingSettingsProfile> {
  return apiFetch<WeighingSettingsProfile>(`${BASE}/settings/profiles/${scope}/apply`, {
    method: 'POST',
    credentials: 'include',
    headers: authHeaders(),
  });
}

export async function fetchAgentSettings(): Promise<WeighingAgentSettings> {
  return apiFetch<WeighingAgentSettings>(`${BASE}/settings/agent-config`, {
    method: 'GET',
    credentials: 'include',
    headers: authHeaders(),
  });
}
