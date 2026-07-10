import type { NewsItem } from '@/types/features/news';

export const NEWS_ACKNOWLEDGED_STATUS_VALUE = 1;

export function isNewsAcknowledged(item: Pick<NewsItem, 'userStatus'>): boolean {
  return item.userStatus?.value === NEWS_ACKNOWLEDGED_STATUS_VALUE;
}

export function needsNewsAcknowledgment(
  item: Pick<NewsItem, 'isRequiredAcknowledgment' | 'userStatus'>,
): boolean {
  return item.isRequiredAcknowledgment && !isNewsAcknowledged(item);
}
