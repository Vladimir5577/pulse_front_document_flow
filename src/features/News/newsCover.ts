interface NewsCoverSource {
  coverImageUrl: string | null;
  coverThumbnailUrl: string | null;
}

/** URL обложки для ленты: превью, при отсутствии — оригинал. */
export function getNewsFeedCoverUrl(item: NewsCoverSource): string | null {
  return item.coverThumbnailUrl ?? item.coverImageUrl;
}

/**
 * URL обложки для детальной страницы: публичное превью (`/media/cache`).
 * Оригинал (`coverImageUrl` → `/uploads/...`) недоступен JWT-клиенту (за stateful-firewall),
 * поэтому в `<img>` он не годится и остаётся лишь дегенеративным фолбэком.
 */
export function getNewsDetailCoverUrl(item: NewsCoverSource): string | null {
  return item.coverThumbnailUrl ?? item.coverImageUrl;
}

/** Запасной URL, если основной не загрузился. */
export function getNewsCoverFallbackUrl(
  item: NewsCoverSource,
  primaryUrl: string | null,
): string | null {
  if (!primaryUrl) {
    return null;
  }

  const candidates = [item.coverThumbnailUrl, item.coverImageUrl].filter(
    (url): url is string => Boolean(url) && url !== primaryUrl,
  );

  return candidates[0] ?? null;
}
