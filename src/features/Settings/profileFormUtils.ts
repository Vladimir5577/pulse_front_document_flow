import { isSimplePassword, MIN_STRONG_PASSWORD_LENGTH } from '@/lib/mustChangePassword';

const IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const MAX_AVATAR_SIZE_BYTES = 5 * 1024 * 1024;
const MIN_OPTIONAL_PASSWORD_LENGTH = 6;

export function isAllowedAvatarFile(file: File): boolean {
  return IMAGE_MIME_TYPES.has(file.type) && file.size <= MAX_AVATAR_SIZE_BYTES;
}

export function getProfileFormValidationError(
  password: string,
  passwordRepeat: string,
  options?: { required?: boolean; login?: string },
): string | null {
  const trimmedPassword = password.trim();
  const trimmedPasswordRepeat = passwordRepeat.trim();
  const required = options?.required === true;
  const minLength = required ? MIN_STRONG_PASSWORD_LENGTH : MIN_OPTIONAL_PASSWORD_LENGTH;

  if (trimmedPassword.length === 0 && trimmedPasswordRepeat.length === 0) {
    return required ? 'Задайте новый пароль.' : null;
  }

  if (trimmedPassword.length === 0 || trimmedPasswordRepeat.length === 0) {
    return 'Для смены пароля заполните оба поля.';
  }

  if (trimmedPassword !== trimmedPasswordRepeat) {
    return 'Пароли не совпадают.';
  }

  if (trimmedPassword.length < minLength) {
    return `Новый пароль должен быть не короче ${minLength} символов.`;
  }

  if (required && isSimplePassword(options?.login ?? '', trimmedPassword)) {
    return 'Пароль слишком простой. Задайте другой.';
  }

  return null;
}

export const profileFormLimits = {
  maxAvatarSizeBytes: MAX_AVATAR_SIZE_BYTES,
};
