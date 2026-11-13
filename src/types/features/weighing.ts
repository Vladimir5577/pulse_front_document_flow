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
  measurement: WeighingMeasurement;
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

