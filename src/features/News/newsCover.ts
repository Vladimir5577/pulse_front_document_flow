interface NewsCoverSource {
  coverImageUrl: string | null;
  coverThumbnailUrl: string | null;
}

/** URL обложки для ленты: превью, при отсутствии — оригинал. */
export function getNewsFeedCoverUrl(item: NewsCoverSource): string | null {
  return item.coverThumbnailUrl ?? item.coverImageUrl;
}

/** URL обложки для детальной страницы: оригинал, при отсутствии — превью. */
export function getNewsDetailCoverUrl(item: NewsCoverSource): string | null {
  return item.coverImageUrl ?? item.coverThumbnailUrl;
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
