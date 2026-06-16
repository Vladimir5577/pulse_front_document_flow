const IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const MAX_AVATAR_SIZE_BYTES = 5 * 1024 * 1024;

export function isAllowedAvatarFile(file: File): boolean {
  return IMAGE_MIME_TYPES.has(file.type) && file.size <= MAX_AVATAR_SIZE_BYTES;
}

export function getProfileFormValidationError(
  password: string,
  passwordRepeat: string,
): string | null {
  const trimmedPassword = password.trim();
  const trimmedPasswordRepeat = passwordRepeat.trim();

  if (trimmedPassword.length === 0 && trimmedPasswordRepeat.length === 0) {
    return null;
  }

  if (trimmedPassword.length === 0 || trimmedPasswordRepeat.length === 0) {
    return 'Для смены пароля заполните оба поля.';
  }

  if (trimmedPassword !== trimmedPasswordRepeat) {
    return 'Пароли не совпадают.';
  }

  if (trimmedPassword.length < 6) {
    return 'Новый пароль должен быть не короче 6 символов.';
  }

  return null;
}

export const profileFormLimits = {
  maxAvatarSizeBytes: MAX_AVATAR_SIZE_BYTES,
};
