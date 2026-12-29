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

/** Кто закрыл задачу отдела по этому договору: decided_by и decided_at. */
export interface PurchaseContractApprover {
  name: string;
  decidedAt: string | null;
}

/** Договор справочника: файл остаётся там, где его загрузили, заявки держат ссылку. */
export interface PurchaseApprovedContract {
  id: number;
  /** Файл договора. Пусто, если в справочник завели только скан. */
  fileId: number | null;
  /** Своё имя договора. Не имя файла. */
  name: string;
  /** Имя файла договора: по нему определяется тип при просмотре. */
  fileName: string;
  /** Заявка, на которой лежит файл договора. Пусто у договора, заведённого в справочнике. */
  purchaseId: number | null;
  uploadedBy: PurchaseUserRef | null;
  createdAt: string | null;
  status: PurchaseChoice;
  /** Действующий: его можно прикрепить к новой заявке. */
  confirmed: boolean;
  approvedByLegal: PurchaseContractApprover | null;
  approvedByAccounting: PurchaseContractApprover | null;
  approvedByDeputy: PurchaseContractApprover | null;
  /** Подписанные сканы, прикреплённые к этому договору. */
  signedContracts: Array<{ id: number; name: string; purchaseId: number | null }>;
  /** Сколько заявок прикреплено. Сам список — отдельный запрос. */
  relatedRequestCount: number;
  /** Сколько файлов прикреплено к договору. Сам список — отдельный запрос. */
  relatedFileCount: number;
}

/** Договор, прикреплённый к заявке ссылкой. */
export interface PurchaseLinkedContract {
  id: number;
  name: string;
  status: PurchaseChoice;
  file: PurchaseFile | null;
  signed: PurchaseFile[];
}

/**
 * Полномочие в модуле закупок — enum PurchaseCapability на бэке.
 *
 * Глобальных ROLE_PURCHASE_* больше нет: права выдаются ролями модуля, а их в
 * JWT не видно. Что можно текущему пользователю, отвечает /purchases/my-access.
 */
export type PurchaseCapability =
  | 'VIEW_ALL'
  | 'MANAGE_DICTIONARIES';

/** Роль модуля: функция участника, адресат задачи маршрута. */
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

/** GET /spa/api/purchase/purchase-roles — роли и расшифровка полномочий, только чтение. */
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
  /** Функции в модуле: по ним маршрут адресует ролевые задачи. */
  roles: PurchaseRoleRef[];
}

export interface PurchaseListItem {
  id: number;
  title: string;
  status: PurchaseChoice;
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
  /** Все позиции сняты («Не закупать»). В списке вместо названия этапа. */
  allExcluded: boolean;
  /** Какой кнопкой создана. Не меняется: от неё форма и потолок суммы. */
  createdAs: PurchaseChoice;
  /**
   * По какому регламенту заявка идёт — снимок на момент подачи. Правка заготовки
   * заявку в пути не трогает, поэтому имя маршрута хранится здесь, а не берётся
   * из справочника.
   */
  route: { templateId: number | null; name: string | null };
  /** У кого заявка сейчас. Это данные этапа, а не статус. */
  currentStage: PurchaseCurrentStage | null;
  /**
   * Этапы маршрута для полосы в списке. В карточке то же поле — полное дерево
   * с задачами: PurchaseStage структурно шире этой сводки.
   */
  stages: PurchaseStageSummary[];
  /** id моей подписи на этой заявке, если её ещё можно снять; иначе null. */
  myApprovedTaskId: number | null;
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
  /** Договор справочника, по которому закупают позицию. */
  contractId: number | null;
  /** По какому счёту позицию оплачивают. */
  invoiceFileId: number | null;
  /** Есть на складе: не покупается, счёт и договор не нужны. */
  inStock: boolean;
}

/** Правка раскладки позиций по счетам и договорам. Присланное поле меняется, остальное остаётся. */
export interface PurchaseBindingsPayload {
  items?: Array<{ id: number; contractId?: number | null; invoiceFileId?: number | null; inStock?: boolean }>;
  files?: Array<{ id: number; color: string }>;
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
 * внутри одного ON_APPROVAL, а этапы при повторной подаче пересобираются, так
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
  /** Расширение объекта в хранилище. Показанное имя на тип файла не влияет. */
  extension: string;
  type: PurchaseChoice;
  /** Цвет счёта (#RRGGBB): им помечены позиции, которые по нему оплачивают. */
  color: string | null;
  /** Подписанный договор: id договора, который он подписывает. */
  contractFileId: number | null;
  uploadedBy: PurchaseUserRef | null;
  createdAt: string | null;
  /** false — вложение уже «сработало» на своей стадии (например договор после оплаты). */
  canDelete: boolean;
  /** Загрузивший, админ или автор черновика. Блокировка договора имя не закрывает. */
  canRename: boolean;
  /** docx и мой этап сейчас: откроется правкой (рецензированием), иначе просмотром. */
  canEdit: boolean;
  downloadUrl: string;
  /** Заявка, на которой лежит файл. У прикреплённого договора это не текущая заявка. */
  purchaseId?: number;
}

/**
 * Ответ открытия OnlyOffice. edit — свой шаг, view — просмотр.
 * config — конфиг DocsAPI.DocEditor целиком, собран и при необходимости подписан
 * сервером; браузер добавляет только обработчики событий.
 */
export interface PurchaseFileEditorOpen {
  mode: 'edit' | 'view';
  /** Подпись сессии участника для «Сохранить». */
  token: string;
  /** Задача, с которой открыт редактор. Пусто у зрителя. */
  taskId: number | null;
  /** Договор и отметка шага: кнопка «Рецензия пройдена» или «Утвердить рецензии». */
  contractReview: 'REVIEW' | 'ACCEPT' | null;
  config: {
    document: { key: string; title: string };
  } & Record<string, unknown>;
}

/** Кем закрывается задача — enum PurchaseTaskAssignment на бэке. */
export type PurchaseTaskAssignment = 'ROLE' | 'DYNAMIC_USERS' | 'AUTHOR' | 'USER';

/**
 * Что на этапе делают — enum PurchaseStagePurpose на бэке.
 *
 * Отдельно от адресата: «разбор» и «ресёрч» остаются собой, даже если роль
 * переименуют или поставят на них другого человека. Оплата, поставка и закрытие
 * тоже этапы маршрута: раньше они были зашитой в код цепочкой статусов, и
 * добавить между ними шаг можно было только правкой бэкенда.
 */
export type PurchaseStagePurpose =
  | 'TRIAGE'
  | 'SOURCING'
  | 'SIGN_OFF'
  | 'PAYMENT'
  | 'DELIVERY';

/** Состояние этапа в живом маршруте заявки. */
export type PurchaseStageStatus =
  | 'PENDING'
  | 'AWAITING_ASSIGNMENT'
  | 'ACTIVE'
  | 'COMPLETED'
  | 'SKIPPED';

/**
 * Адресат ролевой задачи. value — код роли модуля, label — снимок названия на
 * день подписи: роль могли переименовать, а задача должна читаться как тогда.
 */
export interface PurchaseTaskRole {
  value: string | null;
  label: string;
}

/**
 * Задача этапа. Одна задача = одна требуемая подпись.
 *
 * approverRole/approverUser — кого ЖДАЛИ, decidedBy — кто фактически нажал.
 * У ролевой задачи approverUser пуст намеренно: ждали любого носителя роли,
 * и затирать это подписантом нельзя, иначе теряется первый вопрос.
 */
export interface PurchaseTask {
  id: number;
  title: string;
  assignmentType: PurchaseTaskAssignment;
  approverRole: PurchaseTaskRole | null;
  approverUser: PurchaseUserRef | null;
  /** Задачу не закрыть, пока не приложен файл этого типа (например CONTRACT). */
  requiresFileType: string | null;
  /** REVIEW — рецензирование договора, ACCEPT — утверждение чужих рецензий. */
  contractReview: string | null;
  /** Кнопка в редакторе уже нажата — согласование открыто. */
  contractReviewPassed: boolean;
  /** По каким договорам кнопка уже нажата: отметка у каждого договора своя. */
  contractReviewedFileIds: number[];
  decision: PurchaseChoice;
  decidedBy: PurchaseUserRef | null;
  decidedAt: string | null;
  comment: string | null;
  /** Указатель стоит на этой задаче — по ней можно действовать прямо сейчас. */
  isActive: boolean;
  /** Задача адресована мне: лично или через мою роль. */
  isMine: boolean;
}

/**
 * Этап маршрута заявки: несколько задач внутри = параллельные подписи.
 *
 * Параллельность больше не выражается совпадением номеров у соседних строк —
 * группировать плоский список фронт не должен, иерархию отдаёт сервер.
 */
export interface PurchaseStage {
  id: number;
  position: number;
  title: string;
  purpose: { value: PurchaseStagePurpose; label: string };
  /** На решении этого этапа можно отметить «На складе». */
  allowsInStock: boolean;
  /** На решении этого этапа можно снять позицию — «Не закупать». */
  allowsExclude: boolean;
  /** Оплата, поставка, закрытие: согласование позади, отказа на них нет. */
  isExecution: boolean;
  status: { value: PurchaseStageStatus; label: string };
  isActive: boolean;
  /** Разбирающий ещё не выбрал людей: не пустой провал, а ожидание назначения. */
  awaitingAssignment: boolean;
  /** Пул, из которого выбирают людей на динамический этап. */
  candidateRole: PurchaseTaskRole | null;
  startedAt: string | null;
  completedAt: string | null;
  /** Этап открыт дольше отведённых минут. */
  overdue: boolean;
  /** Минут до срока открытого этапа. Отрицательное — насколько просрочен. null — срока нет. */
  minutesLeft: number | null;
  tasks: PurchaseTask[];
}

/** Этап маршрута в строке списка: без задач, их полосе прогресса не нужно. */
export interface PurchaseStageSummary {
  id: number;
  title: string;
  status: { value: PurchaseStageStatus; label: string };
  isActive: boolean;
  /** Этап открыт дольше отведённых минут. */
  overdue: boolean;
}

/** Кто держит заявку сейчас — для строки списка. */
export interface PurchaseCurrentStage {
  id: number;
  position: number;
  title: string;
  purpose: PurchaseStagePurpose;
  labels: string[];
  isMine: boolean;
}

/** Этап, куда разбирающий вправе назначить людей. */
export interface PurchaseAssignableStage {
  id: number;
  title: string;
  /** Из кого выбирать: код роли модуля. */
  candidateRoleCode: string | null;
}

/**
 * Доступные текущему пользователю действия — считает бэкенд.
 *
 * Ни одна кнопка согласования не спрашивает «какой статус»: единственный
 * вопрос — стоит ли указатель на моей задаче. Это касается и оплаты с поставкой:
 * они стали задачами маршрута, поэтому зашитых canAdvance/canConfirm здесь
 * больше нет — их место заняла обычная пара кнопок по активной задаче.
 */
export interface PurchaseActions {
  canEdit: boolean;
  canDelete: boolean;
  canSubmit: boolean;
  canApproveTask: boolean;
  canRejectTask: boolean;
  /**
   * Вернуть заявку на этап ресёрча, не отправляя автору. Доступно тем, кто идёт
   * после закупок: они бракуют пакет документов, а не саму заявку.
   */
  canReturnToSourcing: boolean;
  /** id задачи, по которой я вправе решать; null — сейчас не моя очередь. */
  activeTaskId: number | null;
  /** Снять свою подпись: только собственную и только до исполнения заявки. */
  canRevokeTask: boolean;
  revokableTaskId: number | null;
  canClassify: boolean;
  /**
   * Куда назначать согласантов. Список, а не флаг: динамических этапов в
   * маршруте может быть несколько, и модалка обязана знать, в какой именно
   * этап кладёт людей.
   */
  assignableStages: PurchaseAssignableStage[];
  /** Поставщик и цены: работа отдела закупок, и только пока заявка на их этапе. */
  canEditSourcing: boolean;
  canComment: boolean;
  /** Счета, их цвета и раскладка позиций: отдел закупок на своём шаге. */
  canBindDocuments: boolean;
}

export interface PurchaseDetail extends PurchaseListItem {
  technicalSpec: string | null;
  /** Результат ресёрча отдела закупок: у кого закупаем. Автор его не знает. */
  supplier: string | null;
  stages: PurchaseStage[];
  items: PurchaseItem[];
  /** Причина отказа — только при REJECTED, иначе null. */
  rejectComment: string | null;
  files: PurchaseFile[];
  /** Договоры справочника, прикреплённые к заявке ссылкой. */
  contracts: PurchaseLinkedContract[];
  actions: PurchaseActions;
}

export interface PurchasePagedList<T> {
  items: T[];
  pagination: PurchasePagination;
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

export type PurchaseRequestKind = 'FAST' | 'STANDARD';

/** Этап превью: что получится, если подать заявку по этой заготовке. */
export interface PurchaseRoutePreviewStage {
  position: number;
  title: string;
  purpose: PurchaseStagePurpose;
  /** Людей на этот этап выберет разбирающий — в превью их ещё нет. */
  dynamic: boolean;
}

/** Превью маршрута для формы создания — считает бэк тем же строителем. */
export interface PurchaseRoutePreview {
  kind: PurchaseRequestKind;
  /**
   * Маршрут по умолчанию для этого вида собран. Пока нет — заявку подать нельзя:
   * умолчания в коде нет, чтобы регламент не жил в двух местах.
   */
  isConfigured: boolean;
  route: { id: number; name: string } | null;
  stages: PurchaseRoutePreviewStage[];
  /** Активные заготовки для этого вида — на случай выбора маршрута. */
  options: Array<{ id: number; name: string }>;
}

/**
 * Задача заготовки: кого ждём на этапе.
 *
 * position — порядок показа внутри этапа, а не очередь: задачи одного этапа
 * параллельны, и заявка уходит дальше, когда закрыты все.
 *
 * У динамической задачи (assignmentType: 'DYNAMIC_USERS') roleCode пуст, а в
 * candidateRoleCode лежит пул: людей выбирает разбирающий, задача только
 * резервирует место в этапе.
 */
export interface PurchaseRouteTemplateTask {
  position: number;
  assignmentType: PurchaseTaskAssignment;
  roleCode: string | null;
  candidateRoleCode: string | null;
  /** Свой заголовок; null — берётся название роли. Именно его правит редактор. */
  title: string | null;
  requiresFileType: string | null;
  /** REVIEW — рецензирование, ACCEPT — утверждение рецензий, null — не про договор. */
  contractReview: string | null;
}

/** Этап заготовки: порядок согласования задают именно этапы. */
export interface PurchaseRouteTemplateStage {
  position: number;
  title: string | null;
  purpose: PurchaseStagePurpose;
  /** Можно ли с этого этапа вернуть заявку автору. На исполнении — нельзя. */
  allowsReject: boolean;
  /** На решении этого этапа можно отметить «На складе». */
  allowsInStock: boolean;
  /** На решении этого этапа можно снять позицию — «Не закупать». */
  allowsExclude: boolean;
  /** Сколько минут этап может быть открыт. Пусто — срока нет. */
  reviewMinutes: number | null;
  tasks: PurchaseRouteTemplateTask[];
}

/**
 * Заготовка маршрута: из каких этапов пойдут новые заявки.
 *
 * Заявки в пути правка не трогает — при подаче маршрут копируется в этапы
 * заявки и дальше живёт отдельно.
 */
export interface PurchaseRouteTemplate {
  id: number;
  /** Машинный код: по нему маршрут узнают в логах и в выборе при разборе. */
  code: string;
  name: string;
  description: string | null;
  /** Выключенную заготовку не предложат при подаче, но прошлые заявки её помнят. */
  isActive: boolean;
  sortOrder: number;
  /**
   * Версия заготовки. Форма правки обязана вернуть её в PUT: по ней сервер
   * видит, что админ правил тот маршрут, который открывал, и отклоняет правку,
   * если кто-то успел сохранить свою.
   */
  version: number;
  /** Для каких видов заявок годится. Пусто — годится для всех. */
  allowedKinds: PurchaseRequestKind[];
  updatedBy: PurchaseUserRef | null;
  updatedAt: string | null;
  stages: PurchaseRouteTemplateStage[];
}

/** Маршрут по умолчанию для вида заявки. */
export interface PurchaseRouteDefault {
  kind: PurchaseRequestKind;
  name: string;
  templateId: number | null;
  /** Вид заявки без годного дефолта подать нельзя — экран говорит это прямо. */
  isConfigured: boolean;
  updatedAt: string | null;
}

/** GET /spa/api/purchase/purchase-routes — заготовки, дефолты и справочники для редактора. */
export interface PurchaseRoutesApiResponse {
  items: PurchaseRouteTemplate[];
  defaults: PurchaseRouteDefault[];
  kinds: PurchaseChoice[];
  /** Все роли — пул для динамического этапа. */
  roles: PurchaseChoice[];
  /** Роли, которых можно поставить адресатом задачи. */
  taskRoles: PurchaseChoice[];
  purposes: PurchaseChoice[];
  assignmentTypes: PurchaseChoice[];
  fileTypes: PurchaseChoice[];
  /** Регламент правит только админ: он решает, кого в закупках вообще спрашивают. */
  canManage: boolean;
}

/** Задача в теле PUT/POST заготовки. */
export interface PurchaseRouteTaskPayload {
  assignmentType: PurchaseTaskAssignment;
  roleCode?: string | null;
  candidateRoleCode?: string | null;
  title?: string | null;
  requiresFileType?: string | null;
  contractReview?: string | null;
}

/**
 * Этап в теле PUT/POST. Номера позиций бэк пересчитывает в 1..N по порядку
 * списка, поэтому от фронта нужен только сам порядок.
 */
export interface PurchaseRouteStagePayload {
  purpose: PurchaseStagePurpose;
  title?: string | null;
  allowsReject?: boolean;
  allowsInStock?: boolean;
  allowsExclude?: boolean;
  /** Сколько минут этап может быть открыт. Пусто — срока нет. */
  reviewMinutes?: number | null;
  tasks: PurchaseRouteTaskPayload[];
}

/** Тело PUT /purchase-routes/{id}: заготовка заменяется целиком. */
export interface PurchaseRouteSavePayload {
  code?: string;
  name: string;
  description?: string | null;
  /** Обязательны и непусты: сервер не хранит заготовку, не применимую ни к одному виду. */
  allowedKinds: PurchaseRequestKind[];
  sortOrder?: number;
  /** Версия, которую админ видел, когда открывал форму. Обязательна при правке. */
  version?: number;
  stages: PurchaseRouteStagePayload[];
}

export interface PurchaseFilters {
  search: string;
  status: string;
  /** Мультивыбор статусов чекбоксами (директорский вид). Пусто = без ограничения; приоритетнее status. */
  statuses: string[];
  /** Скрыть заявки дешевле порога. null = без порога. */
  minAmount: number | null;
  /** Только заявки, у которых открытый этап вышел за отведённые минуты. */
  overdue: boolean;
  /** new — первый этап, progress — любой следующий, done — маршрут пройден. Пусто — без отбора. */
  progress: '' | 'new' | 'progress' | 'done';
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
 * Правится только пока заявка стоит на этапе закупок — дальше замы, директор и
 * финдиректор подписывают именно эти цифры.
 */
export interface PurchaseSourcingPayload {
  supplier?: string | null;
  items?: Array<{ id: number; estimatedPrice: string }>;
}

/**
 * Переходы, не связанные с маршрутом. Согласование сюда не входит: решение
 * по задаче — это POST /{id}/tasks/{taskId}/approve|reject, и кто вправе его
 * принять, знает сама задача, а не список действий.
 *
 * Оплата и закрытие отсюда ушли: они стали этапами маршрута и закрываются той
 * же парой кнопок, что и подпись.
 */
export type PurchaseTransitionAction = 'submit';

export interface PurchaseDecisionEntry {
  id: number;
  pay: boolean;
}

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
  decisionCount: number;
  decisionQueueActive: boolean;
  decisionQueue: (PurchaseDecisionEntry | PurchaseDetail)[];
  decisionWindow: PurchaseDetail[];
  decisionQueueLoading: boolean;
  decisionQueueLoaded: boolean;
  decisionQueueError: boolean;
}

/** Тело POST /{id}/triage — все кнопки модалки разбора. */
export interface PurchaseTriagePayload {
  action: 'send' | 'reject' | 'cancel';
  /**
   * Кого вешаем на динамические этапы: { [stageId]: userId[] }.
   *
   * Ключом идёт этап, а не плоский список: динамических этапов в маршруте
   * может быть несколько, и «отметить трёх человек» без указания этапа
   * перестало иметь однозначный смысл. Годные id этапов приходят в
   * actions.assignableStages.
   */
  assignments?: Record<number, number[]>;
  /** Причина мотивированного отказа: обязательна при action: 'reject'. */
  reason?: string;
  /** Правки состава: снятые галочки и изменённое количество. */
  items?: Array<{ id: number; included: boolean; quantity?: string }>;
}
