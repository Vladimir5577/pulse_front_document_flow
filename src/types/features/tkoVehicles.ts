export type TkoVehicleStatus = 'active' | 'inactive' | 'written_off';

export type TkoVehicleAttachmentContext = 'vehicle' | 'internal';

export interface TkoVehicleOrganizationRef {
  id: number;
  name: string;
}

export interface TkoVehicleDriverRef {
  id: number;
  lastname: string | null;
  firstname: string | null;
  patronymic: string | null;
}

export interface TkoVehicleUserRef {
  id: number;
  lastname: string | null;
  firstname: string | null;
}

export interface TkoVehicleAttachment {
  id: number;
  filename: string;
  content_type: string;
  size_bytes: number;
  context: TkoVehicleAttachmentContext;
  created_at: string | null;
}

/** Элемент списка `GET /spa/api/analytics/tko/vehicles`. */
export interface TkoVehicleListItem {
  id: number;
  license_number: string;
  model: string;
  type: string;
  volume: number | null;
  compaction_ratio: number | null;
  fuel_consumption_norm: number | null;
  planned_write_off: string | null;
  status: TkoVehicleStatus | string;
  status_label: string;
  organization: TkoVehicleOrganizationRef | null;
  driver: TkoVehicleDriverRef | null;
}

/** Полный объект `GET /spa/api/analytics/tko/vehicles/{id}`. */
export interface TkoVehicleDetail extends TkoVehicleListItem {
  attachments: {
    vehicle: TkoVehicleAttachment[];
    internal: TkoVehicleAttachment[];
  };
  created_at: string | null;
  updated_at: string | null;
  created_by: TkoVehicleUserRef | null;
  updated_by: TkoVehicleUserRef | null;
}

export interface TkoVehiclePagination {
  current_page: number;
  total_pages: number;
  total_items: number;
  items_per_page: number;
}

export interface TkoVehicleListApiResponse {
  items: TkoVehicleListItem[];
  pagination: TkoVehiclePagination;
}

export interface TkoVehicleDetailApiResponse {
  data: TkoVehicleDetail;
}

export interface TkoVehicleAttachmentApiResponse {
  data: TkoVehicleAttachment;
}

export interface TkoVehicleFilters {
  organizationId: string;
  status: string;
}

export interface TkoVehicleWritePayload {
  license_number: string;
  model: string;
  type: string;
  status: string;
  organization_id?: number | null;
  driver_id?: number | null;
  volume?: number | null;
  compaction_ratio?: number | null;
  fuel_consumption_norm?: number | null;
  planned_write_off?: string | null;
}

export type TkoVehicleSelection = number | 'new' | null;

export interface TkoVehiclesState {
  items: TkoVehicleListItem[];
  page: number;
  pageSize: number;
  total: number;
  filters: TkoVehicleFilters;
  loading: boolean;
  error: string | null;
  selectedVehicleId: TkoVehicleSelection;
  detail: TkoVehicleDetail | null;
  detailLoading: boolean;
  detailError: string | null;
  saveLoading: boolean;
  saveError: string | null;
}
