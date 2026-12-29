import type { OrganizationListItem } from './organizations';

/** GET /spa/api/documents-flow/types */
export interface DocumentTypeDto {
  id: number;
  name: string;
  description?: string | null;
}

export interface DocumentTypesResponse {
  types: DocumentTypeDto[];
}

/** Бланк docx, который создаётся кнопкой «Из шаблона». */
export type DocumentOfficeTemplate =
  | 'order'
  | 'protocol'
  | 'directive'
  | 'decision'
  | 'contract'
  | 'letter'
  | 'service-note'
  | 'report-note';

export interface DocumentsFlowPagination {
  current_page: number;
  total_pages: number;
  total_items: number;
  items_per_page: number;
}

export interface DocumentOrganizationDto {
  id: number;
  name: string;
  path: string;
}

export interface DocumentUserBriefDto {
  id: number;
  fullName: string;
  profession?: string | null;
}

export interface DocumentListItemDto {
  id: number;
  name: string;
  description?: string | null;
  status?: string | null;
  statusLabel?: string | null;
  isPublished: boolean;
  createdAt?: string | null;
  updatedAt?: string | null;
  deadline?: string | null;
  documentType: DocumentTypeDto | null;
  organization: DocumentOrganizationDto | null;
  createdBy: DocumentUserBriefDto | null;
}

export interface IncomingDocumentListItemDto {
  recipientId: number;
  recipientStatus?: string | null;
  recipientStatusLabel?: string | null;
  role: string;
  document: DocumentListItemDto | null;
}

/** GET /spa/api/documents-flow/incoming */
export interface IncomingDocumentsListResponse {
  items: IncomingDocumentListItemDto[];
  pagination: DocumentsFlowPagination;
  filters?: {
    statusChoices: Record<string, string>;
    types: DocumentTypeDto[];
  };
}

/** GET /spa/api/documents-flow/outgoing */
export interface OutgoingDocumentsListResponse {
  items: DocumentListItemDto[];
  pagination: DocumentsFlowPagination;
  filters?: {
    types: DocumentTypeDto[];
  };
}

/** POST /spa/api/documents-flow/documents */
export interface CreateDocumentRequest {
  documentTypeId: number;
  name: string;
  description?: string;
  organizationId?: number;
  status: 'DRAFT' | 'NEW';
  isPublished: boolean;
  deadline?: string;
  executorUserIds?: number[];
  recipientUserIds?: number[];
}

export interface CreateDocumentResponse {
  document: DocumentListItemDto;
}

/** POST /spa/api/documents-flow/outgoing/{id}/attachments */
export interface DocumentAttachmentDto {
  id: number;
  filename: string;
  contentType?: string | null;
  size?: number | null;
  createdAt?: string | null;
  /** «Фамилия Имя» тех, кто поставил штамп, по времени подписи. */
  signers?: string[];
}

/** GET .../outgoing/{documentId}/attachments/{fileId}/name?filename=... */
export interface DocumentFileNameAvailabilityDto {
  available: boolean;
  suggested: string;
}

/** Штамп на PDF-вложении: GET/POST/DELETE .../attachments/{id}/signatures */
export interface DocumentFileSignatureDto {
  id: number;
  user: DocumentUserBriefDto | null;
  page: number;
  x: number;
  y: number;
  createdAt: string;
  isMine: boolean;
}

/** Ответ открытия OnlyOffice. config собран и подписан сервером. */
export interface DocumentFileEditorOpen {
  mode: 'edit' | 'view';
  token: string;
  config: {
    document: { key: string; title: string };
  } & Record<string, unknown>;
}

/** Файл в комментарии к документу. */
export interface DocumentCommentFileDto {
  id: number;
  filename: string;
  contentType?: string | null;
  size?: number | null;
  createdAt?: string | null;
  /** Содержимое сохраняли в редакторе. */
  editedAt?: string | null;
}

/** Комментарий к документу (`comments` в detail-ответах и CRUD API). */
export interface DocumentCommentDto {
  id: number;
  body: string;
  author: DocumentUserBriefDto | null;
  authorId: number;
  createdAt: string | null;
  updatedAt?: string | null;
  canEdit?: boolean;
  canDelete?: boolean;
  /** docx, xlsx, pptx и pdf: автор сообщения, админ или исполнитель. Текст сообщения не открывает. */
  canEditFiles?: boolean;
  files: DocumentCommentFileDto[];
}

export interface DocumentUsersListResponse {
  users: DocumentUserBriefDto[];
}

export interface DocumentsFlowContextResponse {
  isAdmin: boolean;
  organization: DocumentOrganizationDto | null;
}

/** Узел дерева `GET /spa/api/documents-flow/organizations/tree`. */
export type DocumentOrganizationTreeNodeType = 'organization' | 'filial' | 'department';

export interface DocumentOrganizationTreeNodeDto {
  id: number;
  name: string;
  type?: DocumentOrganizationTreeNodeType | null;
  children?: DocumentOrganizationTreeNodeDto[];
}

export interface DocumentOrganizationTreeResponse {
  organizations: DocumentOrganizationTreeNodeDto[];
}

export interface DocumentRecipientRowDto {
  recipientId: number;
  role: string;
  status?: string | null;
  statusLabel?: string | null;
  user: DocumentUserBriefDto | null;
}

export interface DocumentPermissionsDto {
  canView: boolean;
  canEdit: boolean;
  canPublish: boolean;
  canChangeRecipientStatus: boolean;
  canComment?: boolean;
  canViewRecipientHistory?: boolean;
  /** Исполнитель может убрать только свою строку. */
  canLeave?: boolean;
}

export interface DocumentStatusChoiceDto {
  value: string;
  label: string;
}

export interface DocumentUserRecipientDto {
  recipientId: number;
  status?: string | null;
  statusLabel?: string | null;
}

/** GET /spa/api/documents-flow/outgoing/{id} */
export interface OutgoingDocumentDetailResponse {
  document: DocumentListItemDto;
  executors: DocumentRecipientRowDto[];
  recipients: DocumentRecipientRowDto[];
  files: DocumentAttachmentDto[];
  comments: DocumentCommentDto[];
  permissions: DocumentPermissionsDto;
  allowedDocumentStatuses: DocumentStatusChoiceDto[];
}

/** GET /spa/api/documents-flow/incoming/{id} */
export interface IncomingDocumentDetailResponse {
  document: DocumentListItemDto;
  executors: DocumentRecipientRowDto[];
  recipients: DocumentRecipientRowDto[];
  files: DocumentAttachmentDto[];
  comments: DocumentCommentDto[];
  userRecipient: DocumentUserRecipientDto | null;
  allowedRecipientStatuses: DocumentStatusChoiceDto[];
  permissions: DocumentPermissionsDto;
}

export interface UpdateOutgoingDocumentRequest {
  name: string;
  description?: string;
  organizationId?: number;
  status?: string;
  deadline?: string | null;
  isPublished?: boolean;
}

export interface UpdateOutgoingRecipientsRequest {
  executorUserIds: number[];
  recipientUserIds: number[];
}

export interface UpdateIncomingRecipientStatusRequest {
  status: string;
}

/** GET /spa/api/documents-flow/{incoming|outgoing}/{documentId}/recipients/{userId}/history */
export interface DocumentHistoryItemDto {
  id: number;
  createdAt: string | null;
  action: string;
  changedBy: DocumentUserBriefDto | null;
  oldStatus: string | null;
  oldStatusLabel: string | null;
  newStatus: string | null;
  newStatusLabel: string | null;
}

export interface DocumentRecipientHistoryResponse {
  document: Pick<DocumentListItemDto, 'id' | 'name'>;
  historyUser: DocumentUserBriefDto;
  items: DocumentHistoryItemDto[];
}

export type DocumentFlowDirection = 'incoming' | 'outgoing';

export type IncomingDocumentsFilters = {
  status: string;
  typeId: string;
  creator: string;
  name: string;
  createdFrom: string;
  createdTo: string;
};

export type OutgoingDocumentsFilters = {
  typeId: string;
  name: string;
};

export type DocumentsFlowInDocumentsState = {
  active: boolean;
  loading: boolean;
  error: string | null;
  items: IncomingDocumentListItemDto[];
  pagination: DocumentsFlowPagination | null;
  page: number;
  pageSize: number;
  filters: IncomingDocumentsFilters;
  /** Открытый документ в master-detail (правая панель). */
  selectedDocumentId: number | null;
  /** Документ снят с открытия: его уже нет (удалён). Страница убирает ?doc=. */
  closedDocumentId: number | null;
};

export type DocumentsFlowOutDocumentsState = {
  loading: boolean;
  error: string | null;
  items: DocumentListItemDto[];
  pagination: DocumentsFlowPagination | null;
  page: number;
  pageSize: number;
  filters: OutgoingDocumentsFilters;
  /** Открытый документ в master-detail (правая панель). */
  selectedDocumentId: number | null;
};

export type DocumentsFlowDocumentTypesState = {
  loading: boolean;
  error: string | null;
  items: DocumentTypeDto[] | null;
};

export type DocumentsFlowCreateState = {
  submitting: boolean;
  error: string | null;
};

/** Контекст и дерево для picker исполнителей/получателей. */
export type DocumentsFlowPickerState = {
  loading: boolean;
  error: string | null;
  loaded: boolean;
  context: DocumentsFlowContextResponse | null;
  orgTreeNodes: DocumentOrganizationTreeNodeDto[];
};

export type DocumentsFlowSenderOrganizationsState = {
  loading: boolean;
  loaded: boolean;
  items: OrganizationListItem[];
};

export type DocumentsFlowDetailState<T> = {
  loading: boolean;
  error: string | null;
  data: T | null;
};

export type DocumentsFlowState = {
  documentTypes: DocumentsFlowDocumentTypesState;
  create: DocumentsFlowCreateState;
  picker: DocumentsFlowPickerState;
  /** Список организаций для выбора отправителя (админ). */
  senderOrganizations: DocumentsFlowSenderOrganizationsState;
  /** Входящие со статусом получателя «Новый». Бейдж в меню. */
  newIncomingCount: number;
  inDocuments: DocumentsFlowInDocumentsState;
  outDocuments: DocumentsFlowOutDocumentsState;
  incomingDetail: DocumentsFlowDetailState<IncomingDocumentDetailResponse>;
  outgoingDetail: DocumentsFlowDetailState<OutgoingDocumentDetailResponse>;
  outgoingQuickPreview: DocumentsFlowDetailState<OutgoingDocumentDetailResponse>;
  documentHistory: DocumentsFlowDetailState<DocumentRecipientHistoryResponse>;
};

export const DEFAULT_INCOMING_FILTERS: IncomingDocumentsFilters = {
  status: '',
  typeId: '',
  creator: '',
  name: '',
  createdFrom: '',
  createdTo: '',
};

export const DEFAULT_OUTGOING_FILTERS: OutgoingDocumentsFilters = {
  typeId: '',
  name: '',
};
