import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fetchProfileData, updateProfileData } from './profileApi';

const { apiFetchMock } = vi.hoisted(() => ({
  apiFetchMock: vi.fn(),
}));

vi.mock('@/lib/api', () => ({
  apiFetch: apiFetchMock,
}));

function createImageFile(): File {
  return new File([new Uint8Array([1, 2, 3])], 'avatar.png', { type: 'image/png' });
}

describe('profileApi.updateProfileData', () => {
  beforeEach(() => {
    apiFetchMock.mockReset();
    apiFetchMock.mockResolvedValue({
      login: 'user-login',
      phone: '+79990000000',
      status: 'AT_WORK',
    });
  });

  it('does not send password fields when password is empty', async () => {
    const result = await updateProfileData('token-1', {
      login: 'user-login',
      phone: '+79990000000',
      status: 'AT_WORK',
      password: '',
      passwordRepeat: '',
      currentPassword: '',
      avatarFile: null,
    });

    expect(apiFetchMock).toHaveBeenCalledTimes(1);
    const [, options] = apiFetchMock.mock.calls[0] as [string, { body: FormData }];
    const body = options.body;

    expect(body.get('login')).toBe('user-login');
    expect(body.get('phone')).toBe('+79990000000');
    expect(body.get('status')).toBe('AT_WORK');
    expect(body.has('password')).toBe(false);
    expect(body.has('password_repeat')).toBe(false);
    expect(body.has('current_password')).toBe(false);
    expect(body.has('avatar')).toBe(false);
    expect(result.status).toBe('AT_WORK');
  });

  it('sends password and avatar when provided', async () => {
    const avatar = createImageFile();

    await updateProfileData('token-2', {
      login: 'another-login',
      phone: '+78880000000',
      status: 'DISMISSED',
      password: 'new-secret-123',
      passwordRepeat: 'new-secret-123',
      currentPassword: 'old-secret-123',
      avatarFile: avatar,
    });

    expect(apiFetchMock).toHaveBeenCalledTimes(1);
    const [, options] = apiFetchMock.mock.calls[0] as [string, { body: FormData }];
    const body = options.body;

    expect(body.get('password')).toBe('new-secret-123');
    expect(body.get('password_repeat')).toBe('new-secret-123');
    expect(body.get('current_password')).toBe('old-secret-123');
    expect(body.get('avatar')).toBe(avatar);
  });
});

describe('profileApi.fetchProfileData', () => {
  beforeEach(() => {
    apiFetchMock.mockReset();
  });

  it('returns avatar URL from API as-is', async () => {
    apiFetchMock
      .mockResolvedValueOnce({
        login: 'user',
        phone: '+7999',
        status: 'AT_WORK',
        avatarUrl: '/media/cache/resolve/avatar_medium/1/test.png',
      })
      .mockResolvedValueOnce({
        filters: { statusChoices: { AT_WORK: 'Работа' } },
      });

    const data = await fetchProfileData('token-3');

    expect(data.avatarUrl).toBe('/media/cache/resolve/avatar_medium/1/test.png');
    expect(data.statusOptions).toEqual([{ value: 'AT_WORK', label: 'Работа' }]);
  });
});
