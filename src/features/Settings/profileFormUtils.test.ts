import { describe, expect, it } from 'vitest';

import { getProfileFormValidationError, isAllowedAvatarFile } from './profileFormUtils';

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
    expect(getProfileFormValidationError('123', '123')).toBe(
      'Новый пароль должен быть не короче 6 символов.',
    );
  });

  it('accepts valid password pair', () => {
    expect(getProfileFormValidationError('pass123', 'pass123')).toBeNull();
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
