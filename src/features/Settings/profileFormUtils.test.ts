import { describe, expect, it } from 'vitest';

import {
  getCurrentPasswordValidationError,
  getProfileFormValidationError,
  isAllowedAvatarFile,
} from './profileFormUtils';

function createFile(type: string, size: number): File {
  const bytes = new Uint8Array(size);
  return new File([bytes], 'avatar', { type });
}

describe('profileFormUtils', () => {
  it('allows empty passwords (password is unchanged)', () => {
    expect(getProfileFormValidationError('', '')).toBeNull();
  });

  it('requires both password fields when one is filled', () => {
    expect(getProfileFormValidationError('pass123', '')).toBe(
      'Для смены пароля заполните оба поля.',
    );
  });

  it('validates password match', () => {
    expect(getProfileFormValidationError('pass123', 'pass124')).toBe('Пароли не совпадают.');
  });

  it('validates minimal password length', () => {
    expect(getProfileFormValidationError('pass123', 'pass123')).toBe(
      'Новый пароль должен быть не короче 8 символов.',
    );
  });

  it('accepts valid password pair', () => {
    expect(getProfileFormValidationError('pass1234', 'pass1234')).toBeNull();
  });

  it('requires current password only when login or password changes', () => {
    expect(getCurrentPasswordValidationError('', false, false)).toBeNull();
    expect(getCurrentPasswordValidationError('', true, false)).toBe(
      'Для смены логина или пароля укажите текущий пароль.',
    );
    expect(getCurrentPasswordValidationError('', false, true)).toBe(
      'Для смены логина или пароля укажите текущий пароль.',
    );
    expect(getCurrentPasswordValidationError('old-secret', true, true)).toBeNull();
  });

  it('rejects pairs that differ only by whitespace, since the API gets them raw', () => {
    expect(getProfileFormValidationError('pass123', 'pass123 ')).toBe('Пароли не совпадают.');
  });

  it('rejects pairs that differ only by whitespace, since the API gets them raw', () => {
    expect(getProfileFormValidationError('pass123', 'pass123 ')).toBe('Пароли не совпадают.');
  });

  it('allows valid avatar image file', () => {
    const file = createFile('image/png', 1024);
    expect(isAllowedAvatarFile(file)).toBe(true);
  });

  it('rejects invalid avatar mime type', () => {
    const file = createFile('application/pdf', 1024);
    expect(isAllowedAvatarFile(file)).toBe(false);
  });

  it('rejects oversized avatar file', () => {
    const file = createFile('image/jpeg', 6 * 1024 * 1024);
    expect(isAllowedAvatarFile(file)).toBe(false);
  });
});
