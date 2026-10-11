// Только сравнение владельцев токенов для сброса UI; права проверяет сервер.
function tokenIdentity(token: string): string | null {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    const identity = payload.sub ?? payload.username;
    return typeof identity === 'string' || typeof identity === 'number'
      ? JSON.stringify([payload.sub ?? null, payload.username ?? null])
      : null;
  } catch {
    return null;
  }
}

export function hasSameTokenUser(previous: string, next: string): boolean {
  if (previous === next) return true;
  const identity = tokenIdentity(previous);
  return identity !== null && identity === tokenIdentity(next);
}
