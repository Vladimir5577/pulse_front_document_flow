/**
 * Доменные типы модуля «Весовая».
 *
 * API-контракт (черновик): /spa/api/weighing/*.
 * На этапе каркаса реализованы только справочники; взвешивания — заглушки.
 */

/** Тип поля справочника. Набор намеренно узкий: ссылки на другие справочники — этап 2. */
export type WeighingDictionaryFieldType =
  | 'text'
  | 'number'
  | 'boolean'
  | 'date'
  | 'datetime'
  | 'select'
  | 'password';

export interface WeighingDictionaryOption {
  value: string;
  label: string;
}

export interface WeighingDictionaryField {
  key: string;
  label: string;
  type: WeighingDictionaryFieldType;
  required?: boolean;
  /** Подсказка под полем в форме. */
  hint?: string;
  /** Варианты для type === 'select'. */
  options?: readonly WeighingDictionaryOption[];
  /** Ширина колонки в таблице (Tailwind-класс). */
  widthClassName?: string;
  /** Показывать только в форме, не в таблице. */
  formOnly?: boolean;
  /** Имя колонки в легаси-БД (для ETL и сверки). */
  legacyKey?: string;
}

export type WeighingDictionaryGroup =
  | 'Транспорт'
  | 'Грузы и склады'
  | 'Контрагенты'
  | 'КФХ'
  | 'Пользователи'
  | 'Система';

export interface WeighingDictionaryDefinition {
  /** Сегмент API: /dictionaries/{code}. */
  code: string;
  title: string;
  singular: string;
  group: WeighingDictionaryGroup;
  description: string;
  /** Имя таблицы в легаси-БД — для ETL и сверки. */
  legacyTable: string;
  /** Легаси-тег прав (system_dir_AccessPermissions.ControlTag). */
  accessTag: string;
  fields: readonly WeighingDictionaryField[];
  /** По каким полям ищет сервер (подсказка для UI). */
  searchKeys: readonly string[];
}

export type WeighingDictionaryValue = string | number | boolean | null;

export interface WeighingDictionaryRecord {
  id: number;
  /** Мягкое удаление: в легаси — `Deleted`. */
  deleted?: boolean;
  [key: string]: WeighingDictionaryValue | undefined;
}

export type WeighingDictionaryPayload = Record<string, WeighingDictionaryValue>;

export interface WeighingDictionaryListParams {
  code: string;
  page: number;
  pageSize: number;
  search: string;
  includeDeleted?: boolean;
}

export interface WeighingDictionaryListResponse {
  items: WeighingDictionaryRecord[];
  page: number;
  pageSize: number;
  total: number;
}

export interface WeighingDictionarySaveParams {
  code: string;
  id?: number;
  payload: WeighingDictionaryPayload;
}

export interface WeighingDictionaryDemoItem extends WeighingDictionaryRecord {
  [key: string]: WeighingDictionaryValue | undefined;
}

/** Подписанное измерение Station Agent. */
export interface WeighingMeasurement {
  operationId: string;
  stationId: string;
  platform: number;
  terminal: string;
  weightKg: number;
  stable: boolean;
  measuredAt: string;
  sequence: number;
  checksum: string;
}

export type WeighingSessionStatus = 'open' | 'closed' | 'cancelled';

export interface WeighingSession {
  id: number;
  status: WeighingSessionStatus;
  transportNumber: string;
  trailerNumber: string;
  driverName: string;
  firstWeightKg: number;
  secondWeightKg: number | null;
  netWeightKg: number | null;
  firstMeasuredAt: string;
  secondMeasuredAt: string | null;
  createdAt: string;
  cargoId: number | null;
  cargoName: string;
  counterpartyId: number | null;
  counterpartyName: string;
  carrierId: number | null;
  carrierName: string;
  storageId: number | null;
  storageName: string;
  operationTypeId: number | null;
  operationTypeName: string;
  passId: number | null;
  passNumber: string;
}

export interface WeighingSessionListResponse {
  items: WeighingSession[];
  page: number;
  pageSize: number;
  total: number;
}

export interface CreateWeighingSessionPayload {
  measurement?: WeighingMeasurement;
  manualWeightKg?: number | null;
  transportNumber: string;
  trailerNumber: string;
  driverName: string;
  cargoId: number | null;
  counterpartyId: number | null;
  carrierId: number | null;
  storageId: number | null;
  operationTypeId: number | null;
  passId: number | null;
}

export interface CreateFlowWeighingSessionPayload extends CreateWeighingSessionPayload {
  tareKg: number;
}

export interface WeighingMeasurementRecord {
  operationId: string;
  kind: number;
  weightKg: number;
  stable: boolean;
  terminal: string;
  platform: number;
  measuredAt: string;
  checksum: string;
}

export interface WeighingPhoto {
  id: number;
  fileName: string;
  firstWeight: boolean;
  createdAt: string;
  url: string;
}

export interface WeighingPass {
  id: number;
  number: string;
  transportNumber: string;
  trailerNumber: string;
  driverName: string;
  cargoId: number | null;
  cargoName: string;
  counterpartyId: number | null;
  counterpartyName: string;
  carrierId: number | null;
  carrierName: string;
  passTypeId: number;
  passTypeName: string;
  stateId: number;
  stateName: string;
  passEnabled: boolean;
  validUntil: string | null;
  createdAt: string;
}

export interface WeighingPassListResponse {
  items: WeighingPass[];
  page: number;
  pageSize: number;
  total: number;
}

export interface UpdateWeighingSessionPayload {
  transportNumber: string;
  trailerNumber: string;
  driverName: string;
  cargoId: number | null;
  counterpartyId: number | null;
  carrierId: number | null;
  storageId: number | null;
  operationTypeId: number | null;
  firstWeightKg: number;
  secondWeightKg: number | null;
  firstMeasuredAt: string;
  secondMeasuredAt: string | null;
}

export interface WeighingAuditChange {
  old: string | number | null;
  new: string | number | null;
}

export interface WeighingAuditRecord {
  id: number;
  action: 'created' | 'closed' | 'flow_closed' | 'cancelled' | 'edited' | string;
  userId: number;
  userName: string;
  payload: {
    changes?: Record<string, WeighingAuditChange>;
    [key: string]: unknown;
  };
  createdAt: string;
}

export interface WeighingAuditJournalItem extends WeighingAuditRecord {
  sessionId: number;
  transportNumber: string;
}

export interface WeighingAuditJournalResponse {
  items: WeighingAuditJournalItem[];
  page: number;
  pageSize: number;
  total: number;
}

export interface WeighingDictionaryAuditItem {
  id: number;
  code: string;
  recordId: number;
  action: string;
  userId: number;
  userName: string;
  payload: Record<string, unknown>;
  createdAt: string;
}

export interface WeighingDictionaryAuditResponse {
  items: WeighingDictionaryAuditItem[];
  page: number;
  pageSize: number;
  total: number;
}

export interface WeighingPermissions {
  isRoot: boolean;
  permissions: string[];
}

export interface WeighingPermission {
  code: string;
  name: string;
}

export interface WeighingGroupPermissions {
  id: number;
  name: string;
  system: boolean;
  permissions: string[];
}

export interface WeighingRBACResponse {
  permissions: WeighingPermission[];
  groups: WeighingGroupPermissions[];
}

export interface WeighingAppSettings {
  requireDriver: boolean;
  requireTrailer: boolean;
  requireCargo: boolean;
  requireCounterparty: boolean;
  requireCarrier: boolean;
  requireStorage: boolean;
  requireOperationType: boolean;
  visibleDriver: boolean;
  visibleTrailer: boolean;
  visibleCargo: boolean;
  visibleCounterparty: boolean;
  visibleCarrier: boolean;
  visibleStorage: boolean;
  visibleOperationType: boolean;
  visiblePass: boolean;
}

export interface WeighingStation {
  terminalId: number;
  weightRoomId: number;
  weightRoomName: string;
  platformNumber: number;
  terminalModel: string;
  interfaceType: string;
  comName: string;
  baudrate: string;
  parity: string;
  databits: string;
  stopbits: string;
  multiplierWeight: number;
  isModbus: boolean;
  ip: string;
  port: string;
  useSocket: boolean;
  socketIp: string;
  socketPort: string;
  enable: boolean;
  terminalInterval: string;
  updatedAt: string | null;
}

export interface WeighingCamera {
  id: number;
  enable: boolean;
  name: string;
  ip: string;
  port: number;
  login: string;
  waitTime: number;
  tryTimes: number;
  streamTypeMini: number;
  streamTypeFull: number;
  platformNumber: number;
  weightRoomName: string;
  updatedAt: string | null;
}

export type WeighingCameraPayload = Omit<
  WeighingCamera,
  'id' | 'weightRoomName' | 'updatedAt'
>;

export interface WeighingLicense {
  id: number;
  name: string;
  moduleCode: string;
  validUntil: string | null;
  seats: number;
  active: boolean;
  notes: string;
  updatedAt: string | null;
}

export type WeighingLicensePayload = Omit<WeighingLicense, 'id' | 'updatedAt'>;

export interface WeighingSettingsAuditItem {
  id: number;
  scope: string;
  entityId: number;
  action: string;
  userId: number;
  userName: string;
  version: number;
  payload: Record<string, unknown>;
  createdAt: string;
}

export interface WeighingSettingsAuditResponse {
  items: WeighingSettingsAuditItem[];
  page: number;
  pageSize: number;
  total: number;
}

export type WeighingSettingsValues = Record<string, string | number | boolean>;

export interface WeighingSettingsProfile {
  scope: string;
  draft: WeighingSettingsValues;
  applied: WeighingSettingsValues;
  version: number;
  updatedAt: string | null;
  updatedByName: string;
  appliedAt: string | null;
  appliedByName: string;
}

export interface WeighingAgentSettings {
  scopes: Record<string, { version: number; values: WeighingSettingsValues }>;
  updatedAt: string | null;
}

export interface WeighingLoginAuditItem {
  id: number;
  userId: number;
  username: string;
  ip: string;
  userAgent: string;
  result: string;
  reason: string;
  createdAt: string;
}

export interface WeighingLoginAuditResponse {
  items: WeighingLoginAuditItem[];
  page: number;
  pageSize: number;
  total: number;
}

export interface WeighingUser {
  id: number;
  name: string;
  portalUsername: string;
  groupName: string;
  weightRoomId: number;
  weightRoomName: string;
  deleted: boolean;
}

export interface WeighingWeightRoom {
  id: number;
  name: string;
}

export interface WeighingUsersResponse {
  items: WeighingUser[];
  page: number;
  pageSize: number;
  total: number;
}

export interface WeighingFilterPreset {
  name: string;
  filters: Record<string, unknown>;
}

export interface WeighingJournalPreferences {
  filters: Record<string, unknown>;
  columns: string[];
  presets: WeighingFilterPreset[];
  updatedAt?: string | null;
}

export interface WeighingBulkResult {
  updated: number;
  failed: Array<{ id: number; message: string }>;
}

export interface CreateWeighingPassPayload {
  number: string;
  transportNumber: string;
  trailerNumber: string;
  driverName: string;
  cargoId: number | null;
  counterpartyId: number | null;
  carrierId: number | null;
  passTypeId: number;
  validUntil?: string | null;
}

/** Отчёты и печатные документы (этап 6). */

export interface WeighingReportParamOption {
  value: string;
  label: string;
}

export interface WeighingReportParam {
  key: string;
  label: string;
  type: 'date' | 'text' | 'select' | 'session';
  required?: boolean;
  default?: string;
  options?: WeighingReportParamOption[];
}

export interface WeighingReportDefinition {
  code: string;
  title: string;
  group: string;
  description: string;
  kind: 'grid' | 'document';
  formats: string[];
  params: WeighingReportParam[];
}

export interface WeighingReportCatalogResponse {
  items: WeighingReportDefinition[];
}

export interface WeighingReportSettings {
  organizationName: string;
  inn: string;
  kpp: string;
  address: string;
  okpo: string;
  chief: string;
  chiefPosition: string;
  accountant: string;
}

export type WeighingDocumentKind = 'ttn' | 'torg12' | 'invoice';

export interface WeighingTTNDocument {
  id: number;
  sessionId: number;
  saved: boolean;
  ttnNumber: string;
  dogovor: string;
  putevka: string;
  prilozhenie: string;
  customerOrganization: string;
  shipperOrganization: string;
  consigneeOrganization: string;
  payerOrganization: string;
  carrierOrganization: string;
  trailerNumber: string;
  typeOfTrailer: string;
  loadPoint: string;
  uploadPoint: string;
  distance: number;
  routeDistance: number;
  cargoCapacity: number;
  cargoReleaseName: string;
  cargoReleaseWorkAs: string;
  accountantName: string;
  cargoPickUpName: string;
  cargoPickUpWorkAs: string;
  consigneeName: string;
  consigneeWorkAs: string;
  additionalInfo: string;
  priceCargo: number;
  priceTransportation: number;
  forwarder: boolean;
  updatedAt: string | null;
}

export interface WeighingTorg12Document {
  id: number;
  sessionId: number;
  saved: boolean;
  name: string;
  date: string;
  consigneeOrgName: string;
  providerOrgName: string;
  structName: string;
  foundation: string;
  nds: number;
  cargoReleaseName: string;
  cargoReleaseWorkAs: string;
  accountantName: string;
  shipperName: string;
  shipperWorkAs: string;
  cargoPickUpName: string;
  cargoPickUpWorkAs: string;
  consigneeName: string;
  consigneeWorkAs: string;
  proxyName: string;
  proxyDate: string;
  proxyGivenBy: string;
  updatedAt: string | null;
}

export interface WeighingInvoiceDocument {
  id: number;
  sessionId: number;
  saved: boolean;
  name: string;
  date: string;
  nds: number;
  documentName: string;
  chiefName: string;
  accountantName: string;
  businessmanName: string;
  regIpCertificate: string;
  updatedAt: string | null;
}

