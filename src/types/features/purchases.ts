export interface PurchaseChoice {
  value: string;
  label: string;
}

export interface PurchaseUserRef {
  id: number | null;
  name: string;
}

export interface PurchaseListItem {
  id: number;
  title: string;
  status: PurchaseChoice;
  priority: PurchaseChoice;
  organization: { id: number | null; name: string | null };
  createdBy: PurchaseUserRef | null;
  executor: PurchaseUserRef | null;
  totalAmount: number;
  itemsCount: number;
  dueDate: string | null;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface PurchaseItem {
  id: number | null;
  name: string;
  quantity: string;
  unit: string;
  estimatedPrice: string;
  position: number;
}

export interface PurchaseComment {
  id: number;
  author: PurchaseUserRef | null;
  text: string;
  createdAt: string | null;
}

export interface PurchaseHistoryEntry {
  id: number;
  user: PurchaseUserRef | null;
  fromStatus: PurchaseChoice | null;
  toStatus: PurchaseChoice;
  comment: string | null;
  createdAt: string | null;
}

export interface PurchaseFile {
  id: number;
  originalName: string;
  uploadedBy: PurchaseUserRef | null;
  createdAt: string | null;
  downloadUrl: string;
}

/** Доступные текущему пользователю действия — считает бэкенд (Voter). */
export interface PurchaseActions {
  canEdit: boolean;
  canDelete: boolean;
  canSubmit: boolean;
  canApprove: boolean;
  canReject: boolean;
  canTake: boolean;
  canAdvance: boolean;
  nextStatus: PurchaseChoice | null;
  canConfirm: boolean;
  canCancel: boolean;
  canSetPriority: boolean;
  canComment: boolean;
}

export interface PurchaseDetail extends PurchaseListItem {
  description: string | null;
  items: PurchaseItem[];
  comments: PurchaseComment[];
  history: PurchaseHistoryEntry[];
  files: PurchaseFile[];
  actions: PurchaseActions;
}

export interface PurchasePagination {
  current_page: number;
  items_per_page: number;
  total_items: number;
  total_pages: number;
}

export interface PurchaseListApiResponse {
  items: PurchaseListItem[];
  pagination: PurchasePagination;
}

export interface PurchaseFilters {
  search: string;
  status: string;
}

export interface PurchaseItemPayload {
  name: string;
  quantity: number;
  unit: string;
  estimatedPrice: number;
}

export interface PurchaseSavePayload {
  title: string;
  description?: string | null;
  dueDate?: string | null;
  items: PurchaseItemPayload[];
}

export type PurchaseTransitionAction =
  | 'submit'
  | 'approve'
  | 'reject'
  | 'take'
  | 'status'
  | 'confirm'
  | 'cancel'
  | 'priority';

export interface PurchasesState {
  items: PurchaseListItem[];
  page: number;
  pageSize: number;
  total: number;
  filters: PurchaseFilters;
  loading: boolean;
  error: string | null;
  detail: PurchaseDetail | null;
  detailLoading: boolean;
  detailError: string | null;
  saveLoading: boolean;
  saveError: string | null;
  actionLoading: boolean;
}
