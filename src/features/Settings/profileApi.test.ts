import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  fetchProfileAvatarPreview,
  fetchProfileData,
  normalizeAvatarUrl,
  updateProfileData,
} from './profileApi';

const { apiFetchMock } = vi.hoisted(() => ({
  apiFetchMock: vi.fn(),
}));

vi.mock('@/lib/api', () => ({
  apiFetch: apiFetchMock,
}));

function createImageFile(): File {
  return new File([new Uint8Array([1, 2, 3])], 'avatar.png', { type: 'image/png' });
}

describe('profileApi.normalizeAvatarUrl', () => {
  it('keeps spa api avatar path relative when backend returns absolute url', () => {
    expect(
      normalizeAvatarUrl('http://localhost:8080/spa/api/me/avatar?inline=1&v=123'),
    ).toBe('/spa/api/me/avatar?inline=1&v=123');
  });

  it('keeps relative spa api path unchanged', () => {
    expect(normalizeAvatarUrl('/spa/api/me/avatar?inline=1&v=123')).toBe(
      '/spa/api/me/avatar?inline=1&v=123',
    );
  });
});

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
      avatarFile: avatar,
    });

    expect(apiFetchMock).toHaveBeenCalledTimes(1);
    const [, options] = apiFetchMock.mock.calls[0] as [string, { body: FormData }];
    const body = options.body;

    expect(body.get('password')).toBe('new-secret-123');
    expect(body.get('password_repeat')).toBe('new-secret-123');
    expect(body.get('avatar')).toBe(avatar);
  });
});

describe('profileApi.fetchProfileData', () => {
  beforeEach(() => {
    apiFetchMock.mockReset();
  });

  it('returns normalized avatar URL with backend base for media paths', async () => {
    const prev = process.env.NEXT_PUBLIC_BACKEND_URL;
    try {
      process.env.NEXT_PUBLIC_BACKEND_URL = 'http://localhost:8080/';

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

      expect(data.avatarUrl).toBe('http://localhost:8080/media/cache/resolve/avatar_medium/1/test.png');
      expect(data.statusOptions).toEqual([{ value: 'AT_WORK', label: 'Работа' }]);
    } finally {
      process.env.NEXT_PUBLIC_BACKEND_URL = prev;
    }
  });

  it('normalizes absolute spa api avatar url to relative path', async () => {
    apiFetchMock
      .mockResolvedValueOnce({
        login: 'user',
        phone: '+7999',
        status: 'AT_WORK',
        avatarUrl: 'http://localhost:8080/spa/api/me/avatar?inline=1&v=123',
      })
      .mockResolvedValueOnce({
        filters: { statusChoices: { AT_WORK: 'Работа' } },
      });

    const data = await fetchProfileData('token-4');

    expect(data.avatarUrl).toBe('/spa/api/me/avatar?inline=1&v=123');
  });

  it('keeps relative media path when backend env is not set', async () => {
    const prev = process.env.NEXT_PUBLIC_BACKEND_URL;
    try {
      delete process.env.NEXT_PUBLIC_BACKEND_URL;

      apiFetchMock
        .mockResolvedValueOnce({
          login: 'user',
          phone: '+7999',
          status: 'AT_WORK',
          avatarUrl: '/media/cache/resolve/avatar_medium/1/fallback.png',
        })
        .mockResolvedValueOnce({
          filters: { statusChoices: { AT_WORK: 'Работа' } },
        });

      const data = await fetchProfileData('token-5');
      expect(data.avatarUrl).toBe('/media/cache/resolve/avatar_medium/1/fallback.png');
    } finally {
      process.env.NEXT_PUBLIC_BACKEND_URL = prev;
    }
  });
});

describe('profileApi.fetchProfileAvatarPreview', () => {
  beforeEach(() => {
    apiFetchMock.mockReset();
  });

  it('requests avatar as blob with auth header via relative spa path', async () => {
    const originalCreateObjectURL = URL.createObjectURL;
    const createObjectURLMock = vi.fn(() => 'blob:preview-url');
    Object.defineProperty(URL, 'createObjectURL', {
      value: createObjectURLMock,
      configurable: true,
      writable: true,
    });

    apiFetchMock.mockResolvedValue(new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' }));

    const previewUrl = await fetchProfileAvatarPreview(
      'token-avatar',
      'http://localhost:8080/spa/api/me/avatar?v=1',
    );

    expect(previewUrl).toBe('blob:preview-url');
    expect(apiFetchMock).toHaveBeenCalledWith(
      '/spa/api/me/avatar?v=1',
      expect.objectContaining({
        method: 'GET',
        responseType: 'blob',
        headers: { Authorization: 'Bearer token-avatar' },
      }),
    );

    Object.defineProperty(URL, 'createObjectURL', {
      value: originalCreateObjectURL,
      configurable: true,
      writable: true,
    });
  });
});
