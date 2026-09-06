export interface NewsTypeChoice {
  value: string;
  label: string;
}

export interface NewsAuthor {
  id: number | null;
  name: string;
  avatarUrl: string | null;
}

export interface NewsUserStatus {
  value: number;
  label: string;
}

export interface NewsItem {
  id: number;
  title: string | null;
  type: NewsTypeChoice | null;
  content: string | null;
  author: NewsAuthor | null;
  isActive: boolean;
  isRequiredAcknowledgment: boolean;
  coverImageUrl: string | null;
  coverThumbnailUrl: string | null;
  createdAt: string | null;
  commentCount: number;
  userStatus: NewsUserStatus | null;
}

export interface NewsPagination {
  current_page: number;
  total_pages: number;
  total_items: number;
  items_per_page: number;
}

export interface NewsListApiResponse {
  items: NewsItem[];
  pagination: NewsPagination;
  filters: {
    typeChoices: NewsTypeChoice[];
  };
  /** Сколько обязательных публикаций ещё не прочитано — по всей ленте, не по странице. */
  unacknowledgedCount?: number;
}

export interface NewsFile {
  id: number | null;
  title: string | null;
  extension: string | null;
  downloadUrl: string | null;
  previewUrl: string | null;
}

export interface NewsDetail extends NewsItem {
  files: NewsFile[];
}

export interface NewsComment {
  id: number | null;
  content: string | null;
  author: NewsAuthor | null;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface NewsCommentsResponse {
  items: NewsComment[];
  total: number;
}

export interface NewsAcknowledgeResponse {
  success: boolean;
  userStatus: NewsUserStatus;
}

export interface NewsAcknowledgedPayload {
  postId: number;
  response: NewsAcknowledgeResponse;
}

export interface NewsState {
  items: NewsItem[];
  typeChoices: NewsTypeChoice[];
  page: number;
  pageSize: number;
  total: number;
  selectedType: string;
  unacknowledgedOnly: boolean;
  activeOnly: boolean;
  unacknowledgedCount: number;
  loading: boolean;
  error: string | null;
  detail: NewsDetail | null;
  detailLoading: boolean;
  detailError: string | null;
  /** Какой пост ждём: поздний ответ по другому id в detail не пишется (FE-16). */
  detailRequestedId: number | null;
  comments: NewsComment[];
  /** Пост, к которому относятся comments (FE-56). */
  commentsPostId: number | null;
  /** Номер последнего запроса комментариев — гонка страниц одного поста. */
  commentsRequestSeq: number;
  commentsTotal: number;
  commentsPage: number;
  commentsLimit: number;
  commentsLoading: boolean;
  commentsError: string | null;
  commentSubmitting: boolean;
  acknowledgingPostId: number | null;
  createLoading: boolean;
}
