export interface NewsTypeChoice {
  value: string;
  label: string;
}

export interface NewsAuthor {
  id: number | null;
  name: string;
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
  unacknowledgedCount: number;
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
  hasMore: boolean;
  nextOffset: number;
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
  unacknowledgedCount: number;
  loading: boolean;
  error: string | null;
  detail: NewsDetail | null;
  detailLoading: boolean;
  detailError: string | null;
  comments: NewsComment[];
  commentsTotal: number;
  commentsPage: number;
  commentsOffset: number;
  commentsLimit: number;
  commentsHasMore: boolean;
  commentsLoading: boolean;
  commentsError: string | null;
  commentSubmitting: boolean;
  acknowledgingPostId: number | null;
  createLoading: boolean;
  createError: string | null;
}
