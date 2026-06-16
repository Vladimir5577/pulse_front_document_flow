import { apiFetch } from '@/lib/api';

export interface ProfileStatusOption {
  value: string;
  label: string;
}

export interface ProfileData {
  login: string;
  phone: string;
  status: string;
  avatarUrl: string | null;
  statusOptions: ProfileStatusOption[];
}

interface MeResponse {
  login?: string;
  phone?: string | null;
  status?: string | null;
  avatar?: string | null;
  avatarUrl?: string | null;
}

interface UsersListResponse {
  filters?: {
    statusChoices?: Record<string, string>;
  };
}

interface UpdateProfilePayload {
  login: string;
  phone: string;
  status: string;
  password: string;
  passwordRepeat: string;
  avatarFile: File | null;
}

function resolveBackendBaseUrl(): string {
  const raw = process.env.NEXT_PUBLIC_BACKEND_URL;
  const normalized = typeof raw === 'string' ? raw.trim() : '';
  if (!normalized || normalized === 'undefined' || normalized === 'null') {
    return '';
  }
  return normalized.replace(/\/+$/, '');
}

function extractPathFromAbsoluteUrl(url: string): string {
  try {
    const parsed = new URL(url);
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return url;
  }
}

/** Нормализует URL аватара для same-origin загрузки через Next proxy. */
export function normalizeAvatarUrl(url: string | null | undefined): string | null {
  if (!url) {
    return null;
  }

  let trimmed = url.trim();
  const httpIndex = trimmed.indexOf('http://');
  const httpsIndex = trimmed.indexOf('https://');
  const absoluteIndex = httpIndex >= 0 ? httpIndex : httpsIndex >= 0 ? httpsIndex : -1;
  if (absoluteIndex > 0) {
    trimmed = trimmed.slice(absoluteIndex);
  }

  const path = /^https?:\/\//i.test(trimmed) ? extractPathFromAbsoluteUrl(trimmed) : trimmed;

  // SPA API — всегда относительный путь (прокси /spa/api на Next).
  if (path.startsWith('/spa/api/')) {
    return path;
  }

  // Медиа Liip — относительный путь, если нет явного backend URL.
  if (path.startsWith('/media/')) {
    const backendBaseUrl = resolveBackendBaseUrl();
    return backendBaseUrl ? `${backendBaseUrl}${path}` : path;
  }

  if (!path.startsWith('/')) {
    return path;
  }

  const backendBaseUrl = resolveBackendBaseUrl();
  return backendBaseUrl ? `${backendBaseUrl}${path}` : path;
}

function mapStatusOptions(data: UsersListResponse): ProfileStatusOption[] {
  const statusChoices = data.filters?.statusChoices ?? {};
  return Object.entries(statusChoices).map(([value, label]) => ({ value, label }));
}

export async function fetchProfileData(accessToken: string): Promise<ProfileData> {
  const [me, usersList] = await Promise.all([
    apiFetch<MeResponse>('/spa/api/me', {
      method: 'GET',
      credentials: 'include',
      headers: { Authorization: `Bearer ${accessToken}` },
    }),
    apiFetch<UsersListResponse>('/spa/api/users?page=1&page_size=1', {
      method: 'GET',
      credentials: 'include',
      headers: { Authorization: `Bearer ${accessToken}` },
    }),
  ]);

  return mapMeResponseToProfileData(me, mapStatusOptions(usersList));
}

export async function fetchProfileAvatarPreview(accessToken: string, avatarUrl: string): Promise<string> {
  const requestPath = normalizeAvatarUrl(avatarUrl) ?? avatarUrl;

  const blob = await apiFetch<Blob>(requestPath, {
    method: 'GET',
    credentials: 'include',
    headers: { Authorization: `Bearer ${accessToken}` },
    responseType: 'blob',
    isCustomErrorHandler: true,
  });

  if (!(blob instanceof Blob)) {
    throw new Error('Avatar response is not a blob');
  }

  const isImageBlob =
    blob.type.startsWith('image/') ||
    blob.type === '' ||
    blob.type === 'application/octet-stream';

  if (!isImageBlob) {
    throw new Error('Avatar response is not an image blob');
  }

  return URL.createObjectURL(blob);
}

function mapMeResponseToProfileData(
  me: MeResponse,
  statusOptions: ProfileStatusOption[],
): ProfileData {
  return {
    login: me.login ?? '',
    phone: me.phone ?? '',
    status: me.status ?? '',
    avatarUrl: normalizeAvatarUrl(me.avatarUrl ?? me.avatar ?? null),
    statusOptions,
  };
}

export async function updateProfileData(
  accessToken: string,
  payload: UpdateProfilePayload,
): Promise<Omit<ProfileData, 'statusOptions'>> {
  const formData = new FormData();
  formData.set('login', payload.login.trim());
  formData.set('phone', payload.phone.trim());
  formData.set('status', payload.status);

  if (payload.password.trim().length > 0) {
    formData.set('password', payload.password);
    formData.set('password_repeat', payload.passwordRepeat);
  }

  if (payload.avatarFile) {
    formData.set('avatar', payload.avatarFile);
  }

  const me = await apiFetch<MeResponse>('/spa/api/me', {
    method: 'POST',
    credentials: 'include',
    headers: { Authorization: `Bearer ${accessToken}` },
    body: formData,
  });

  return {
    login: me.login ?? '',
    phone: me.phone ?? '',
    status: me.status ?? '',
    avatarUrl: normalizeAvatarUrl(me.avatarUrl ?? me.avatar ?? null),
  };
}
