const IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const MAX_AVATAR_SIZE_BYTES = 5 * 1024 * 1024;
/** Как на бэкенде (MeController): короче восьми символов пароль не примут. */
export const MIN_PASSWORD_LENGTH = 8;

export function isAllowedAvatarFile(file: File): boolean {
  return IMAGE_MIME_TYPES.has(file.type) && file.size <= MAX_AVATAR_SIZE_BYTES;
}

export function getProfileFormValidationError(
  password: string,
  passwordRepeat: string,
): string | null {
  // Trim только для «поле не заполнено»: сравнивать и мерить длину нужно те же
  // строки, что уходят на сервер, иначе 'secret' и 'secret ' проходят проверку
  // как одинаковые, а API получает разные пароли.
  const passwordFilled = password.trim().length > 0;
  const passwordRepeatFilled = passwordRepeat.trim().length > 0;

  if (!passwordFilled && !passwordRepeatFilled) {
    return null;
  }

  if (!passwordFilled || !passwordRepeatFilled) {
    return 'Для смены пароля заполните оба поля.';
  }

  if (password !== passwordRepeat) {
    return 'Пароли не совпадают.';
  }

  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Новый пароль должен быть не короче ${MIN_PASSWORD_LENGTH} символов.`;
  }

  return null;
}

/**
 * Смена логина или пароля подтверждается текущим паролем (BE-27) — сервер
 * без него откажет, а форма должна сказать об этом до отправки.
 */
export function getCurrentPasswordValidationError(
  currentPassword: string,
  loginChanged: boolean,
  passwordFilled: boolean,
): string | null {
  if (!loginChanged && !passwordFilled) {
    return null;
  }

  if (currentPassword.length === 0) {
    return 'Для смены логина или пароля укажите текущий пароль.';
  }

  return null;
}

export const profileFormLimits = {
  maxAvatarSizeBytes: MAX_AVATAR_SIZE_BYTES,
};
