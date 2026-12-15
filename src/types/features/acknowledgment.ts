/** Документы к ознакомлению. Контракт — `/spa/api/acknowledgment`. */

export type AckAudience = 'ALL' | 'SELECTED';

export type AckStatus = 'ACKNOWLEDGED' | 'DISAGREED' | 'LATER';

export type AckReportFilter = 'ACKNOWLEDGED' | 'DISAGREED' | 'LATER' | 'pending';

export interface AckCategory {
  id: number;
  name: string;
  sort: number;
}

export interface AckFile {
  id: number;
  name: string;
  createdAt: string;
  size?: number | null;
}

export interface AckStats {
  total: number;
  done: number;
  acknowledged: number;
  disagreed: number;
  later: number;
  pending: number;
}

export interface AckDocument {
  id: number;
  title: string;
  description: string | null;
  category: AckCategory | null;
  audience: AckAudience;
  deadline: string | null;
  isOverdue?: boolean;
  isDraft?: boolean;
  publishedAt: string | null;
  archivedAt: string | null;
  filesCount?: number;
  files?: AckFile[];
  stats?: AckStats;
  myStatus?: AckStatus | null;
  myStatusLabel?: string | null;
  myComment?: string | null;
  myActedAt?: string | null;
}

export interface AckListResponse {
  items: AckDocument[];
  total: number;
  page?: number;
  limit?: number;
}

export interface AckReportRow {
  userId: number;
  name: string;
  status: AckStatus | null;
  statusLabel: string | null;
  comment: string | null;
  actedAt: string | null;
}

export interface AckReportResponse {
  document: AckDocument;
  items: AckReportRow[];
  total: number;
  page: number;
  limit: number;
}

export interface AckDocumentPayload {
  categoryId: number;
  title: string;
  description?: string | null;
  audience?: AckAudience;
  deadline?: string | null;
  userIds?: number[];
}

export interface AckAssignee {
  id: number;
  name: string;
}

export interface AcknowledgmentState {
  pendingCount: number;
  selectedDocumentId: number | null;
  adminSelectedDocumentId: number | null;

  myItems: AckDocument[];
  myTotal: number;
  myPage: number;
  myLimit: number;
  myLoading: boolean;
  myError: string | null;

  document: AckDocument | null;
  /** id документа, ответ по которому сейчас ждём: отсекает поздние ответы по уже закрытому. */
  documentRequestedId: number | null;
  documentLoading: boolean;
  documentError: string | null;

  categories: AckCategory[];
  categoriesLoading: boolean;

  adminItems: AckDocument[];
  adminTotal: number;
  adminPage: number;
  adminLimit: number;
  adminLoading: boolean;
  adminError: string | null;

  adminDocument: AckDocument | null;
  /** То же для админской карточки и её отчёта. */
  adminDocumentRequestedId: number | null;
  adminDocumentLoading: boolean;
  adminDocumentError: string | null;

  /** Отдельный слот для модалки «Быстрый просмотр карточки», чтобы не затирать правую панель. */
  previewDocument: AckDocument | null;
  previewDocumentRequestedId: number | null;
  previewDocumentLoading: boolean;

  reportItems: AckReportRow[];
  reportTotal: number;
  reportPage: number;
  reportLimit: number;
  reportLoading: boolean;

  actionLoading: boolean;
}
