export interface PurchaseChoice {
  value: string;
  label: string;
}

export interface PurchaseUserRef {
  id: number | null;
  name: string;
  /** Должность (Worker.profession); null, если у пользователя нет карточки работника. */
  position?: string | null;
}

export interface PurchaseCategoryRef {
  id: number;
  name: string | null;
}

export interface PurchaseCategoryItem {
  id: number;
  name: string;
}

export interface PurchaseCategory {
  id: number;
  name: string;
  /** Ответственный: при подаче заявки с этой категорией автоматически приглашается согласантом. */
  responsible: { id: number; name: string } | null;
  items: PurchaseCategoryItem[];
}

export interface PurchaseListItem {
  id: number;
  title: string;
  status: PurchaseChoice;
  priority: PurchaseChoice;
  organization: {
    id: number | null;
    name: string | null;
    /** Полный путь «Организация / Филиал / Департамент» — показывается директору. */
    path?: string | null;
  };
  category: PurchaseCategoryRef | null;
  law: PurchaseChoice | null;
  method: PurchaseChoice | null;
  /** Пояснительная записка — показывается директору в ховере по строке. */
  justification: string | null;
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
  /** Ссылка на номенклатуру справочника — только у позиций, добавленных подбором из категории. */
  categoryItemId: number | null;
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
  type: PurchaseChoice;
  uploadedBy: PurchaseUserRef | null;
  createdAt: string | null;
  /** false — вложение уже «сработало» на своей стадии (записка после подачи, договор после оплаты). */
  canDelete: boolean;
  downloadUrl: string;
}

/** Приглашённый согласант; confirmedAt = null — ещё не подтвердил. */
export interface PurchaseApprover {
  id: number;
  user: PurchaseUserRef | null;
  invitedBy: PurchaseUserRef | null;
  confirmedAt: string | null;
  createdAt: string | null;
}

/** Доступные текущему пользователю действия — считает бэкенд (Voter). */
export interface PurchaseActions {
  canEdit: boolean;
  canDelete: boolean;
  canSubmit: boolean;
  canSendToApprovers: boolean;
  canSendToDirector: boolean;
  canClassify: boolean;
  canInvite: boolean;
  canConfirmApproval: boolean;
  canApprove: boolean;
  canReject: boolean;
  canAdvance: boolean;
  nextStatus: PurchaseChoice | null;
  canConfirm: boolean;
  canCancel: boolean;
  canSetPriority: boolean;
  canComment: boolean;
}

export interface PurchaseDetail extends PurchaseListItem {
  description: string | null;
  technicalSpec: string | null;
  approvers: PurchaseApprover[];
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

/** Настройки модуля закупок (GET/PUT /spa/api/purchases/settings). */
export interface PurchaseSettings {
  /** Заявки дешевле этой суммы не идут к директору. 0 — выключено. */
  ceoApproveMinAmount: number;
}

export interface PurchaseFilters {
  search: string;
  status: string;
  /** Мультивыбор статусов чекбоксами (директорский вид). Пусто = без ограничения; приоритетнее status. */
  statuses: string[];
  /** Скрыть заявки дешевле порога. null = без порога. */
  minAmount: number | null;
  /** Таб «Я согласант»: только заявки, куда пользователя пригласили. */
  asApprover: boolean;
}

export interface PurchaseItemPayload {
  name: string;
  quantity: number;
  unit: string;
  estimatedPrice: number;
  categoryItemId?: number | null;
}

export interface PurchaseSavePayload {
  title: string;
  description?: string | null;
  justification?: string | null;
  technicalSpec?: string | null;
  categoryId?: number | null;
  law?: string | null;
  method?: string | null;
  dueDate?: string | null;
  items: PurchaseItemPayload[];
}

export interface PurchaseClassificationPayload {
  categoryId?: number | null;
  law?: string | null;
  method?: string | null;
}

export type PurchaseTransitionAction =
  | 'submit'
  | 'send-to-approvers'
  | 'send-to-director'
  | 'approve'
  | 'reject'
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
  categories: PurchaseCategory[];
  categoriesLoading: boolean;
  categoriesLoaded: boolean;
  categoriesError: string | null;
}
