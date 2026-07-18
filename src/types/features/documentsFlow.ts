/** GET /spa/api/documents-flow/types */
export interface DocumentTypeDto {
  id: number;
  name: string;
  description?: string | null;
}

export interface DocumentTypesResponse {
  types: DocumentTypeDto[];
}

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
}

/** Файл в комментарии к документу. */
export interface DocumentCommentFileDto {
  id: number;
  filename: string;
  contentType?: string | null;
  size?: number | null;
  createdAt?: string | null;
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
  organizationId: number;
  status: 'DRAFT' | 'NEW';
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

export type DocumentCreateFormValues = {
  name: string;
  description: string;
  organizationId: number | null;
  deadline: string;
  executorUserIds: number[];
  recipientUserIds: number[];
};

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
  loading: boolean;
  error: string | null;
  items: IncomingDocumentListItemDto[];
  pagination: DocumentsFlowPagination | null;
  page: number;
  pageSize: number;
  filters: IncomingDocumentsFilters;
  /** Доступные статусы получателя для быстрого фильтра (из ответа списка). */
  statusChoices: Record<string, string> | null;
  /** Доступные типы документов для фильтра (из ответа списка). */
  typeChoices: DocumentTypeDto[] | null;
};

export type DocumentsFlowOutDocumentsState = {
  loading: boolean;
  error: string | null;
  items: DocumentListItemDto[];
  pagination: DocumentsFlowPagination | null;
  page: number;
  pageSize: number;
  filters: OutgoingDocumentsFilters;
  /** Доступные типы документов для фильтра (из ответа списка). */
  typeChoices: DocumentTypeDto[] | null;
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

export type DocumentsFlowDetailState<T> = {
  loading: boolean;
  error: string | null;
  data: T | null;
};

export type DocumentsFlowState = {
  documentTypes: DocumentsFlowDocumentTypesState;
  create: DocumentsFlowCreateState;
  picker: DocumentsFlowPickerState;
  inDocuments: DocumentsFlowInDocumentsState;
  outDocuments: DocumentsFlowOutDocumentsState;
  incomingDetail: DocumentsFlowDetailState<IncomingDocumentDetailResponse>;
  outgoingDetail: DocumentsFlowDetailState<OutgoingDocumentDetailResponse>;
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
