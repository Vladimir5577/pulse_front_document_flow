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
  /** Положение тумблера в справочнике. */
  isActive: boolean;
  /** Предлагать ли в форме заявки: свой тумблер И тумблер категории. */
  available: boolean;
  /** Ссылка через imgproxy; null — картинки нет. */
  imageUrl: string | null;
}

export interface PurchaseCategory {
  id: number;
  name: string;
  isActive: boolean;
  imageUrl: string | null;
  items: PurchaseCategoryItem[];
}

/**
 * Полномочие в модуле закупок — enum PurchaseCapability на бэке.
 *
 * Глобальных ROLE_PURCHASE_* больше нет: права выдаются ролями модуля, а их в
 * JWT не видно. Что можно текущему пользователю, отвечает /purchases/my-access.
 */
export type PurchaseCapability =
  | 'VIEW_ALL'
  | 'MANAGE_DICTIONARIES'
  | 'RUN_EXECUTION'
  | 'SUPERVISE';

/** Роль модуля: функция участника, адресат шага маршрута. */
export interface PurchaseRoleRef {
  code: string;
  name: string;
}

/**
 * Роль со своими полномочиями. Набор ролей задан enum PurchaseRoleCode на бэке
 * и правится вместе с регламентом: экрана управления ролями нет, админ только
 * выдаёт их людям на экране участников.
 */
export interface PurchaseModuleRole extends PurchaseRoleRef {
  capabilities: PurchaseCapability[];
}

/** GET /spa/api/purchase-roles — роли и расшифровка полномочий, только чтение. */
export interface PurchaseRolesApiResponse {
  items: PurchaseModuleRole[];
  capabilities: PurchaseChoice[];
}

/**
 * Моё место в модуле (GET /purchases/my-access): чем гейтятся экраны.
 *
 * capabilities приходят уже с обходом для ROLE_ADMIN — фронт их не досчитывает,
 * иначе кнопки разъедутся с тем, что реально пропускает сервер.
 */
export interface PurchaseMyAccess {
  /** Состав участников и выдача им ролей — это выдача прав, её ведёт админ. */
  isAdmin: boolean;
  capabilities: PurchaseCapability[];
  roles: PurchaseRoleRef[];
}

/** Строка справочника согласантов: кого директор может отметить в заявке. */
export interface PurchaseApprover {
  id: number;
  position: number;
  /** position у пользователя — должность (Worker.profession), не путать с порядком в списке. */
  user: { id: number | null; name: string; position: string | null };
  /** Функции в модуле: по ним маршрут адресует ролевые шаги. */
  roles: PurchaseRoleRef[];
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
  /** Описание — директор читает его в ховере по строке и в разборе заявок. */
  description: string | null;
  createdBy: PurchaseUserRef | null;
  executor: PurchaseUserRef | null;
  totalAmount: number;
  itemsCount: number;
  /** Какой кнопкой создана. Не меняется: от неё форма и потолок суммы. */
  createdAs: PurchaseChoice;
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
  /** Что именно нужно: марка, характеристики, ссылка на аналог. Заполняет автор. */
  description: string | null;
  quantity: string;
  unit: string;
  estimatedPrice: string;
  position: number;
  /** Ссылка на номенклатуру справочника — только у позиций, добавленных подбором из категории. */
  categoryItemId: number | null;
  /** Директор снял галочку: позиция не закупается, но в заявке видна. */
  excluded: boolean;
  /** Утверждённое директором количество; null — сколько просил автор. */
  approvedQuantity: string | null;
}

export interface PurchaseComment {
  id: number;
  author: PurchaseUserRef | null;
  text: string;
  createdAt: string | null;
}

/**
 * Строка ленты истории.
 *
 * Пишется каждое действие, а не только смена статуса: всё согласование идёт
 * внутри одного ON_APPROVAL, а шаги при повторной подаче пересобираются, так
 * что след «кто что нажал» живёт отдельно от них. Отсюда и `action`: у
 * большинства строк fromStatus совпадает с toStatus, и без кода события лента
 * выглядела бы как «На согласовании → На согласовании».
 *
 * null — строки, записанные до появления поля.
 */
export interface PurchaseHistoryEntry {
  id: number;
  user: PurchaseUserRef | null;
  action: PurchaseChoice | null;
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
  /** false — вложение уже «сработало» на своей стадии (например договор после оплаты). */
  canDelete: boolean;
  downloadUrl: string;
}

export type PurchaseApproverKind = 'ROLE' | 'USER';
export type PurchaseStepDecision = 'PENDING' | 'APPROVED' | 'REJECTED';

/**
 * Что на шаге делают — enum PurchaseStepPurpose на бэке.
 *
 * Отдельно от адресата: «разбор» и «ресёрч» остаются собой, даже если роль
 * переименуют или поставят на них другого человека.
 */
export type PurchaseStepPurpose = 'TRIAGE' | 'SOURCING' | 'SIGN_OFF';

/**
 * Адресат ролевого шага. value — код роли модуля, label — снимок названия на
 * день подписи: роль могли переименовать, а шаг должен читаться как тогда.
 */
export interface PurchaseStepRole {
  value: string | null;
  label: string;
}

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
  approverRole: PurchaseStepRole | null;
  approverUser: PurchaseUserRef | null;
  /** Назначение шага: по нему фронт отличает разбор и ресёрч от обычной подписи. */
  purpose: { value: PurchaseStepPurpose; label: string };
  /** Шаг не закрыть, пока не приложен файл этого типа (например CONTRACT). */
  requiresFileType: string | null;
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
  /**
   * Вернуть заявку на шаг отдела закупок, не отправляя автору. Доступно тем,
   * кто идёт после закупок: они бракуют пакет документов, а не саму заявку.
   */
  canReturnToDepartment: boolean;
  /** id шага, по которому я вправе решать; null — сейчас не моя очередь. */
  activeStepId: number | null;
  /** Снять свою подпись: только собственную и только до исполнения заявки. */
  canRevokeStep: boolean;
  revokableStepId: number | null;
  canClassify: boolean;
  /**
   * Отметить профильных замов: в маршруте есть слот под них, и мой шаг разбора
   * стоит раньше. Считает бэк — слот задаётся в маршруте, и по шагам заявки
   * фронт его не увидит: при подаче слот не превращается в шаг.
   */
  canAssignApprovers: boolean;
  /** Поставщик и цены: работа отдела закупок, и только пока заявка на их шаге. */
  canEditSourcing: boolean;
  canAdvance: boolean;
  nextStatus: PurchaseChoice | null;
  /** Закрыть в архив. Отдел закупок и только когда приложен УПД. */
  canConfirm: boolean;
  canCancel: boolean;
  canSetPriority: boolean;
  canComment: boolean;
}

export interface PurchaseDetail extends PurchaseListItem {
  technicalSpec: string | null;
  /** Результат ресёрча отдела закупок: у кого закупаем. Автор его не знает. */
  supplier: string | null;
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
 * Правит отдел закупок, читают все.
 */
export interface PurchaseSettings {
  /** До какой суммы доступна короткая форма быстрой заявки. */
  fastMaxAmount: number;
}

/** Превью маршрута для формы создания — считает бэк тем же строителем. */
export interface PurchaseRoutePreview {
  kind: 'FAST' | 'STANDARD';
  steps: Array<{ position: number; title: string }>;
}

export type PurchaseRequestKind = 'FAST' | 'STANDARD';

/**
 * Шаг заготовки маршрута: кого ждём и что на шаге делают.
 *
 * position — порядок, а не номер по счёту: одинаковая у нескольких шагов
 * означает параллельные подписи, и заявка уходит дальше, когда закрыта вся
 * позиция.
 *
 * У слота профильных замов (approverKind: 'USER') роли нет: подписантов
 * назначает директор на разборе, а шаг при подаче только резервирует позицию.
 */
export interface PurchaseRouteStep {
  position: number;
  approverKind: PurchaseApproverKind;
  roleCode: string | null;
  roleName: string | null;
  purpose: PurchaseStepPurpose;
  purposeName: string;
  /** Свой заголовок; null — берётся название роли. Именно его правит редактор. */
  title: string | null;
  /** Готовый заголовок: свой, иначе название роли. */
  label: string;
  requiresFileType: string | null;
}

/**
 * Заготовка маршрута вида заявки: из каких шагов пойдут новые заявки.
 *
 * Заявки в пути правка не трогает — при подаче маршрут копируется в шаги
 * заявки и дальше живёт отдельно.
 */
export interface PurchaseRoute {
  kind: PurchaseRequestKind;
  name: string;
  /**
   * Маршрут собран. Пока нет — заявки этого вида подать нельзя: умолчания в
   * коде нет, чтобы регламент не жил в двух местах и не расходился сам с собой.
   */
  isConfigured: boolean;
  updatedAt: string | null;
  updatedBy: string | null;
  steps: PurchaseRouteStep[];
}

/** GET /spa/api/purchase-routes — оба маршрута и справочники для редактора. */
export interface PurchaseRoutesApiResponse {
  items: PurchaseRoute[];
  roles: PurchaseChoice[];
  purposes: PurchaseChoice[];
  approverKinds: PurchaseChoice[];
  fileTypes: PurchaseChoice[];
  /** Регламент правит только админ: он решает, кого в закупках вообще спрашивают. */
  canManage: boolean;
}

/**
 * Шаг в теле PUT. Номера позиций бэк пересчитывает в 1..N, сохраняя группы,
 * поэтому от фронта нужен только порядок и то, какие шаги идут параллельно.
 */
export interface PurchaseRouteStepPayload {
  position: number;
  approverKind: PurchaseApproverKind;
  roleCode?: string | null;
  purpose?: PurchaseStepPurpose;
  title?: string | null;
  requiresFileType?: string | null;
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
  description?: string | null;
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
 * Результат ресёрча отдела закупок: у кого закупаем и по каким ценам.
 *
 * Правится только пока заявка стоит на шаге закупок — дальше замы, директор и
 * финдиректор подписывают именно эти цифры.
 */
export interface PurchaseSourcingPayload {
  supplier?: string | null;
  items?: Array<{ id: number; estimatedPrice: string }>;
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
  /**
   * Мои полномочия в модуле. В сторе, а не в компоненте: по ним гейтятся все
   * экраны модуля, и спрашивать сервер на каждом переходе незачем.
   */
  access: PurchaseMyAccess | null;
  accessLoading: boolean;
  accessLoaded: boolean;
}

/** Тело POST /{id}/director-decision — все кнопки модалки разбора. */
export interface PurchaseDirectorDecision {
  action: 'send' | 'reject' | 'cancel';
  /**
   * Профильные замы, которых директор вешает на заявку. Отмечать их можно
   * только на первичном решении: их позиция в маршруте стоит после отдела
   * закупок, и с итогового шага сервер такое назначение отклонит.
   */
  approverIds?: number[];
  /** Причина мотивированного отказа: обязательна при action: 'reject'. */
  reason?: string;
  /** Правки состава: снятые галочки и изменённое количество. */
  items?: Array<{ id: number; included: boolean; quantity?: string }>;
}
