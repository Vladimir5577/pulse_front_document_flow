/**
 * Кэш подписного JWT Mercure на вкладку. Вынесен в модуль без зависимостей,
 * чтобы его мог сбрасывать authStorageListener (middleware стора) без
 * циклического импорта через apiFetch → store.
 */
let cached: { token: string; expiresAt: number } | null = null;

const EXPIRY_MARGIN_MS = 30_000;

export function getCachedMercureToken(): string | null {
  if (cached && cached.expiresAt > Date.now() + EXPIRY_MARGIN_MS) {
    return cached.token;
  }
  return null;
}

/** Когда истекает кэшированный токен (ms since epoch); 0 — токена нет. */
export function getCachedMercureTokenExpiry(): number {
  return cached?.expiresAt ?? 0;
}

export function setCachedMercureToken(token: string, expiresInSeconds: number): void {
  cached = { token, expiresAt: Date.now() + Math.max(60, expiresInSeconds) * 1000 };
}

/** Сброс — при выходе из системы: следующему пользователю чужой токен не нужен. */
export function clearMercureTokenCache(): void {
  cached = null;
}
