/** Инвентаризация ТМЦ. Контракт — symfony_documents_flow, /spa/api/inventory/*. */

export type InventoryItemStatus = 'in_stock' | 'in_use' | 'under_repair' | 'written_off';

export interface InventoryCategoryRef {
  id: number;
  name: string;
}

export interface InventoryOrganizationRef {
  id: number;
  name: string;
  fullName: string | null;
  /** Путь от корня дерева: «Головная / Филиал / Департамент». */
  path: string | null;
}

export interface InventoryUserRef {
  id: number;
  lastname: string;
  firstname: string;
  patronymic: string;
  login: string | null;
}

export interface InventoryCategory {
  id: number;
  name: string;
  isActive: boolean;
}

export interface InventoryOrganizationOption {
  id: number;
  name: string;
  fullName: string | null;
  path: string | null;
  parentId: number | null;
}

/**
 * Компактная ссылка на документ поступления в карточке позиции — без файлов.
 * Её видит любой, кто видит позицию, включая ответственного за категорию,
 * которому сам документ закрыт.
 */
export interface InventoryUpdRef {
  id: number;
  number: string;
  date: string;
  /** «УПД №УТ-1043 от 12.11.2024» — готовая подпись, собирает бэкенд. */
  label: string;
}

export interface InventoryItem {
  id: number;
  name: string;
  /** null — у предмета нет инвентарного номера (стёртая бирка, мебель без учёта). */
  inventoryNumber: string | null;
  serialNumber: string | null;
  /** null — позиция ещё не разобрана, ищется фильтром «Без категории». */
  category: InventoryCategoryRef | null;
  organization: InventoryOrganizationRef;
  /** null — не присвоен либо закреплён за уволенным сотрудником. */
  assignedTo: InventoryUserRef | null;
  /** null — позиция заведена без документа: первичная инвентаризация, старая мебель. */
  upd: InventoryUpdRef | null;
  status: InventoryItemStatus;
  statusLabel: string;
  description: string | null;
  price: string | null;
  purchasedAt: string | null;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface InventoryMyItem {
  id: number;
  name: string;
  inventoryNumber: string | null;
  serialNumber: string | null;
  category: InventoryCategoryRef | null;
  organization: Pick<InventoryOrganizationRef, 'id' | 'name' | 'path'>;
  status: InventoryItemStatus;
  statusLabel: string;
  description: string | null;
}

/** GET /spa/api/inventory/my-items */
export interface InventoryMyItemsApiResponse {
  items: InventoryMyItem[];
  pagination: InventoryPagination;
}

export type InventoryHistoryAction =
  | 'created'
  | 'assigned'
  | 'unassigned'
  | 'status_changed'
  | 'moved'
  | 'category_changed';

export interface InventoryHistoryEntry {
  id: number;
  action: InventoryHistoryAction;
  actionLabel: string;
  oldStatus: InventoryItemStatus | null;
  oldStatusLabel: string | null;
  newStatus: InventoryItemStatus | null;
  newStatusLabel: string | null;
  oldAssignedTo: InventoryUserRef | null;
  newAssignedTo: InventoryUserRef | null;
  comment: string | null;
  changedBy: InventoryUserRef | null;
  createdAt: string | null;
}

export interface InventoryAccess {
  id: number;
  user: InventoryUserRef;
  organization: InventoryOrganizationRef;
  /** null вместе с isOrganizationAdmin = true — админ всей организации. */
  category: InventoryCategoryRef | null;
  isOrganizationAdmin: boolean;
  createdBy: Pick<InventoryUserRef, 'id' | 'login'> | null;
  createdAt: string | null;
}

export interface InventoryAccessApiResponse {
  access: InventoryAccess[];
  /**
   * Может ли текущий пользователь выдавать и отзывать привязки хоть где-нибудь.
   * У ответственного за категорию — false: роль пускает его на экран, но список
   * приходит пустым, а выдача вернёт 403. По одной роли эти зоны не различить.
   */
  canManage: boolean;
}

/** Документ поступления целиком. Файлы приходят отдельным полем в карточке. */
export interface InventoryUpd {
  id: number;
  number: string;
  date: string;
  supplier: string | null;
  label: string;
  organization: InventoryOrganizationRef;
  createdBy: Pick<InventoryUserRef, 'id' | 'login'> | null;
  createdAt: string | null;
  /** Только в карточке: сколько позиций приехало по документу. В списке не приходит. */
  itemsCount?: number;
}

export interface InventoryUpdFile {
  id: number;
  filename: string;
  contentType: string;
  sizeBytes: number;
  uploadedBy: Pick<InventoryUserRef, 'id' | 'login'> | null;
  createdAt: string | null;
}

export interface InventoryUpdListApiResponse {
  upd: InventoryUpd[];
  pagination: InventoryPagination;
  /** Может ли пользователь заводить документы. У ответственного за категорию — false. */
  canManage: boolean;
}

export interface InventoryUpdDetailApiResponse {
  upd: InventoryUpd;
  files: InventoryUpdFile[];
}

export interface InventoryUpdFilters {
  search: string;
  organizationId: string;
  dateFrom: string;
  dateTo: string;
}

export interface InventoryUpdPayload {
  number: string;
  date: string;
  supplier: string | null;
  /** Только при создании: у существующего документа организация не меняется. */
  organizationId?: number;
}

export interface InventoryPagination {
  current_page: number;
  total_pages: number;
  total_items: number;
  items_per_page: number;
}

export interface InventoryListApiResponse {
  items: InventoryItem[];
  pagination: InventoryPagination;
}

/**
 * Все значения строковые: так фильтры единообразно сбрасываются и проверяются
 * на «есть ли что-то применённое» (как в заявках на договор).
 *
 * `categoryId: 'none'` — фильтр «Без категории» (no_category=1).
 * Владелец на сервере — три взаимоисключающих флага; на UI это один селект:
 * `ownership` = unassigned|fired, либо `assignedToId` для конкретного сотрудника.
 */
export interface InventoryFilters {
  search: string;
  organizationId: string;
  categoryId: string;
  status: string;
  ownership: string;
  /** Конкретный владелец → query assigned_to_id. Взаимоисключает ownership. */
  assignedToId: string;
  /** id документа поступления — им карточка УПД показывает, что по нему приехало. */
  updId: string;
}

/**
 * Сортировка держится отдельно от фильтров: она не сужает выборку, и попади она
 * в InventoryFilters — «Сбросить фильтры» гасил бы её заодно, а проверка «есть ли
 * что-то применённое» считала бы отсортированный список отфильтрованным и показывала
 * бы пустое состояние «Ничего не найдено» вместо «Имущества пока нет».
 *
 * Значения совпадают с белым списком ItemRepository::SORTABLE.
 */
export type InventorySortColumn = 'id' | 'name' | 'inventoryNumber' | 'status' | 'createdAt';

export type InventorySortDirection = 'ASC' | 'DESC';

export interface InventorySort {
  column: InventorySortColumn;
  direction: InventorySortDirection;
}

export interface InventoryItemPayload {
  organizationId?: number;
  categoryId?: number | null;
  /** Документ поступления — только при заведении; у существующей позиции это операция. */
  updId?: number | null;
  name?: string;
  inventoryNumber?: string | null;
  serialNumber?: string | null;
  description?: string | null;
  price?: number | null;
  purchasedAt?: string | null;
  status?: InventoryItemStatus;
}

export interface InventoryState {
  items: InventoryItem[];
  page: number;
  pageSize: number;
  total: number;
  filters: InventoryFilters;
  sort: InventorySort;
  loading: boolean;
  error: string | null;

  selectedItemId: number | null;

  detail: InventoryItem | null;
  detailLoading: boolean;
  detailError: string | null;

  history: InventoryHistoryEntry[];
  historyLoading: boolean;
  /**
   * Для какой позиции история уже запрошена. Именно отметка, а не «список непустой»:
   * у позиции без записей и у неудавшегося запроса список пуст, и проверка по длине
   * запускала бы загрузку заново на каждый ответ — бесконечным кругом.
   */
  historyItemId: number | null;

  saveLoading: boolean;
  actionLoading: boolean;

  categories: InventoryCategory[];
  categoriesLoading: boolean;
  /**
   * Именно флаг, а не «список непустой»: справочник бывает пуст на свежей базе,
   * и проверка по длине заставляла бы перезагружать его на каждом экране.
   */
  categoriesLoaded: boolean;

  organizations: InventoryOrganizationOption[];
  organizationsLoading: boolean;
  organizationsLoaded: boolean;

  accessRows: InventoryAccess[];
  accessLoading: boolean;
  accessCanManage: boolean;

  myItems: InventoryMyItem[];
  myItemsPage: number;
  myItemsTotal: number;
  myItemsSearch: string;
  myItemsLoading: boolean;
  myItemsError: string | null;

  updList: InventoryUpd[];
  updPage: number;
  updTotal: number;
  updFilters: InventoryUpdFilters;
  updLoading: boolean;
  updError: string | null;
  updCanManage: boolean;

  /**
   * Документы для выбора в форме позиции. Отдельно от `updList`: тот постраничный
   * и с фильтрами экрана «Документы», а пикеру нужен полный набор — иначе он показал
   * бы то, что осталось от чужого фильтра.
   */
  updOptions: InventoryUpd[];
  updOptionsLoading: boolean;
  updOptionsLoaded: boolean;

  updDetail: InventoryUpd | null;
  updFiles: InventoryUpdFile[];
  updDetailLoading: boolean;
  updFileBusy: boolean;
}
