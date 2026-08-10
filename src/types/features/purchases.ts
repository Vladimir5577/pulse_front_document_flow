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
  /** Какой кнопкой создана. Не меняется: от неё форма и потолок суммы. */
  createdAs: PurchaseChoice;
  /** Текущий шаблон маршрута — отдел закупок мог переключить на заготовку. */
  routeTemplate: { id: number | null; name: string | null } | null;
  /** У кого заявка сейчас. Это данные шага, а не статус. */
  currentStep: PurchaseCurrentStep | null;
  /** id моей подписи на этой заявке, если её ещё можно снять; иначе null. */
  myApprovedStepId: number | null;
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

export type PurchaseApproverKind = 'ROLE' | 'USER' | 'CATEGORY_RESPONSIBLE';
export type PurchaseStepDecision = 'PENDING' | 'APPROVED' | 'REJECTED';

/**
 * Шаг маршрута согласования. Одна строка = одна требуемая подпись.
 *
 * approverRole/approverUser — кого ЖДАЛИ, decidedBy — кто фактически нажал.
 * У ролевого шага approverUser пуст намеренно: ждали любого носителя роли,
 * и затирать это подписантом нельзя, иначе теряется первый вопрос.
 */
export interface PurchaseStep {
  id: number;
  /** Номер этапа: одинаковый у нескольких шагов = параллельно, ждём всех. */
  position: number;
  title: string | null;
  approverRole: PurchaseChoice | null;
  approverUser: PurchaseUserRef | null;
  /** Шаг не закрыть, пока не приложен файл этого типа (например CONTRACT). */
  requiresFileType: string | null;
  /** Обязательный участник: двигать можно, удалить нельзя. */
  mandatory: boolean;
  decision: PurchaseChoice;
  decidedBy: PurchaseUserRef | null;
  decidedAt: string | null;
  comment: string | null;
  /** Указатель стоит на этом шаге — по нему можно действовать прямо сейчас. */
  isActive: boolean;
  /** Шаг адресован мне: лично или через мою роль. */
  isMine: boolean;
}

/** Кто держит заявку сейчас — для строки списка. */
export interface PurchaseCurrentStep {
  position: number;
  labels: string[];
  isMine: boolean;
}

/**
 * Доступные текущему пользователю действия — считает бэкенд.
 *
 * Согласование больше не спрашивает «какой статус»: единственный вопрос —
 * стоит ли указатель на моём шаге, отсюда одна пара кнопок на все роли.
 */
export interface PurchaseActions {
  canEdit: boolean;
  canDelete: boolean;
  canSubmit: boolean;
  canApproveStep: boolean;
  canRejectStep: boolean;
  /** id шага, по которому я вправе решать; null — сейчас не моя очередь. */
  activeStepId: number | null;
  /** Снять свою подпись — только директор и только своё решение. */
  canRevokeStep: boolean;
  revokableStepId: number | null;
  /** Маршрут правится, только пока указатель на первом шаге отдела закупок. */
  canEditRoute: boolean;
  /** Заявка ушла дальше — вернуть указатель можно только отзывом. */
  canRecall: boolean;
  canClassify: boolean;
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
  steps: PurchaseStep[];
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

/**
 * Настройки модуля (GET/PUT /spa/api/purchases/settings).
 *
 * Два независимых числа, друг друга НЕ ограничивают: потолок быстрых 20 000
 * при пороге директора 5 000 — штатная ситуация, быстрая заявка на 8 000 просто
 * получит в маршруте его шаг. «Быстрая» — это форма, а не длина маршрута.
 * Порог правит директор, потолок — отдел закупок; читают все.
 */
export interface PurchaseSettings {
  /** От какой суммы шаг директора обязателен в маршруте. 0 — всегда. */
  ceoApproveMinAmount: number;
  /** До какой суммы доступна короткая форма быстрой заявки. */
  fastMaxAmount: number;
}

/** Шаблон маршрута: справочник отдела закупок. */
export interface PurchaseRouteTemplateStep {
  id: number | null;
  position: number;
  kind: PurchaseApproverKind;
  role: PurchaseChoice | null;
  user: { id: number | null; name: string } | null;
  title: string | null;
  requiresFileType: string | null;
}

export interface PurchaseRouteTemplate {
  id: number;
  name: string;
  /** FAST/STANDARD — стартовый шаблон под кнопку; null — заготовка. */
  isDefaultFor: 'FAST' | 'STANDARD' | null;
  active: boolean;
  steps: PurchaseRouteTemplateStep[];
}

/** Превью маршрута для формы создания — считает бэк тем же строителем. */
export interface PurchaseRoutePreview {
  kind: 'FAST' | 'STANDARD';
  steps: Array<{ position: number; title: string }>;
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
  /** Только при создании: какую кнопку нажали. Потом не меняется. */
  createdAs?: 'FAST' | 'STANDARD';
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

/**
 * Переходы, не связанные с маршрутом. Согласование сюда не входит: решение
 * по шагу — это POST /{id}/steps/{stepId}/approve|reject, и кто вправе его
 * принять, знает сам шаг, а не список действий.
 */
export type PurchaseTransitionAction =
  | 'submit'
  | 'status'
  | 'confirm'
  | 'cancel'
  | 'priority'
  | 'recall';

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
  /** Шаблоны маршрутов: нужны переключателю у отдела закупок и справочнику. */
  routeTemplates: PurchaseRouteTemplate[];
  routeTemplatesLoading: boolean;
  routeTemplatesLoaded: boolean;
}

/** Тело PUT /{id}/route: либо переключение шаблона, либо список шагов целиком. */
export interface PurchaseRoutePayload {
  templateId?: number;
  steps?: Array<{
    position: number;
    kind: 'ROLE' | 'USER';
    role?: string;
    userId?: number;
    title?: string | null;
    requiresFileType?: string | null;
  }>;
}
