import type { NewsDetail, NewsItem } from '@/types/features/news';

function readNullableString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value : null;
}

/** Нормализует поля обложки (camelCase / snake_case). */
export function normalizeNewsCoverFields<T extends Record<string, unknown>>(raw: T) {
  return {
    coverImageUrl: readNullableString(raw.coverImageUrl) ?? readNullableString(raw.cover_image_url),
    coverThumbnailUrl:
      readNullableString(raw.coverThumbnailUrl) ?? readNullableString(raw.cover_thumbnail_url),
  };
}

export function normalizeNewsItem(raw: Record<string, unknown>): NewsItem {
  const cover = normalizeNewsCoverFields(raw);

  return {
    id: Number(raw.id),
    title: readNullableString(raw.title),
    type:
      raw.type && typeof raw.type === 'object'
        ? {
          value: String((raw.type as Record<string, unknown>).value ?? ''),
          label: String((raw.type as Record<string, unknown>).label ?? ''),
        }
        : null,
    content: readNullableString(raw.content),
    author:
      raw.author && typeof raw.author === 'object'
        ? {
          id: (raw.author as Record<string, unknown>).id as number | null,
          name: String((raw.author as Record<string, unknown>).name ?? ''),
          avatarUrl:
            readNullableString((raw.author as Record<string, unknown>).avatarUrl) ??
            readNullableString((raw.author as Record<string, unknown>).avatar_url),
        }
        : null,
    isActive: Boolean(raw.isActive ?? raw.is_active),
    isRequiredAcknowledgment: Boolean(
      raw.isRequiredAcknowledgment ?? raw.is_required_acknowledgment,
    ),
    ...cover,
    createdAt: readNullableString(raw.createdAt) ?? readNullableString(raw.created_at),
    commentCount: Number(raw.commentCount ?? raw.comment_count ?? 0),
    userStatus:
      raw.userStatus && typeof raw.userStatus === 'object'
        ? {
          value: Number((raw.userStatus as Record<string, unknown>).value),
          label: String((raw.userStatus as Record<string, unknown>).label ?? ''),
        }
        : raw.user_status && typeof raw.user_status === 'object'
          ? {
            value: Number((raw.user_status as Record<string, unknown>).value),
            label: String((raw.user_status as Record<string, unknown>).label ?? ''),
          }
          : null,
  };
}

export function normalizeNewsDetail(raw: Record<string, unknown>): NewsDetail {
  const item = normalizeNewsItem(raw);
  const files = Array.isArray(raw.files) ? raw.files : [];

  return {
    ...item,
    files: files as NewsDetail['files'],
  };
}
