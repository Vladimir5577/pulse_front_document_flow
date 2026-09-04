const IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const MAX_AVATAR_SIZE_BYTES = 5 * 1024 * 1024;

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

  if (password.length < 6) {
    return 'Новый пароль должен быть не короче 6 символов.';
  }

  return null;
}

export const profileFormLimits = {
  maxAvatarSizeBytes: MAX_AVATAR_SIZE_BYTES,
};
