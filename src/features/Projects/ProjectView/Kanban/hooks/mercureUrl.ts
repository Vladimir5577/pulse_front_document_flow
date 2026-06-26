/**
 * Возвращает публичный URL Mercure-хаба из NEXT_PUBLIC_MERCURE_URL.
 * Пустая строка означает «realtime отключён» — хуки в этом случае не подписываются.
 *
 * EventSource не умеет слать заголовки, и проксирование next.config сюда не
 * применяется — нужен прямой публичный URL хаба, доступный из браузера.
 */
export function resolveMercureUrl(): string {
  const raw = process.env.NEXT_PUBLIC_MERCURE_URL;
  const normalized = typeof raw === 'string' ? raw.trim() : '';
  if (!normalized || normalized === 'undefined' || normalized === 'null') {
    return '';
  }
  return normalized;
}
