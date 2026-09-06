import { apiFetch } from '@/lib/api';

export interface ProfileStatusOption {  value: string;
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
  /** Обязателен при смене логина или пароля — сервер иначе отклонит (BE-27). */
  currentPassword: string;
  avatarFile: File | null;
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

function mapMeResponseToProfileData(
  me: MeResponse,
  statusOptions: ProfileStatusOption[],
): ProfileData {
  return {
    login: me.login ?? '',
    phone: me.phone ?? '',
    status: me.status ?? '',
    avatarUrl: me.avatarUrl ?? me.avatar ?? null,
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

  if (payload.currentPassword.length > 0) {
    formData.set('current_password', payload.currentPassword);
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
    avatarUrl: me.avatarUrl ?? me.avatar ?? null,
  };
}
