export type PolygonVehicleStatus = 'active' | 'inactive' | 'written_off';
export type PolygonScaleStatus = 'ok' | 'malfunction' | 'offline';
export type PolygonCameraStatus = 'ok' | 'offline';

export interface PolygonRef {
  id: number;
  name: string;
}

export interface PolygonItem {
  id: number;
  name: string;
  gps_lat: number | null;
  gps_lng: number | null;
  contact_name: string | null;
  contact_phone: string | null;
  is_active: boolean;
  sort_order: number;
  today_weighings_count: number;
  total_weighings_count: number;
  last_weighed_at: string | null;
  weigh_gate_online: boolean;
  weigh_gate_camera_connected: boolean;
  weigh_gate_scale_connected: boolean;
  weigh_gate_scale_malfunction: boolean;
  weigh_gate_scale_zero_kg: number | null;
  weigh_gate_last_seen_at: string | null;
}

export interface PolygonActivityItem {
  id: number;
  polygon: PolygonRef | null;
  scale_status: PolygonScaleStatus | string;
  camera_status: PolygonCameraStatus | string;
  scale_zero_kg: number | null;
  created_at: string | null;
}

export interface PolygonActivityListApiResponse {
  items: PolygonActivityItem[];
  pagination: PolygonPagination;
}

export interface PolygonActivityFilters {
  polygonId: string;
  scaleStatus: string;
  cameraStatus: string;
  dateFrom: string;
  dateTo: string;
}

export interface PolygonsListApiResponse {
  items: PolygonItem[];
  weigh_gate_password: string;
}

export interface PolygonWritePayload {
  name: string;
  gps_lat: number | null;
  gps_lng: number | null;
  contact_name: string | null;
  contact_phone: string | null;
  is_active: boolean;
}

export interface PolygonDetailApiResponse {
  data: PolygonItem;
}

export interface PolygonReorderItem {
  id: number;
  position: number;
}

export interface PolygonWeighingVehicleRef {
  id: number;
  license_number: string;
  model: string | null;
  type: string | null;
  volume: number | null;
  net_weight: number | null;
  status: PolygonVehicleStatus | string;
}

export interface PolygonWeighingItem {
  id: number;
  polygon: PolygonRef | null;
  vehicle: PolygonWeighingVehicleRef | null;
  plate: string;
  weight_kg: number;
  has_photo: boolean;
  weighed_at: string | null;
  created_at: string | null;
}

export interface PolygonWeighingSummary {
  total_count: number;
  total_weight_kg: number;
}

export interface PolygonPagination {
  current_page: number;
  total_pages: number;
  total_items: number;
  items_per_page: number;
}

export interface PolygonWeighingsListApiResponse {
  items: PolygonWeighingItem[];
  summary: PolygonWeighingSummary;
  pagination: PolygonPagination;
}

export interface PolygonWeighingUpdatePayload {
  plate: string;
  weight_kg: number;
}

export interface PolygonWeighingDetailApiResponse {
  data: PolygonWeighingItem;
}

export interface PolygonWeighingFilters {
  polygonId: string;
  dateFrom: string;
  dateTo: string;
  plate: string;
  hasVehicle: '' | 'true' | 'false';
}

export interface PolygonVehicleOrgRef {
  id: number;
  name: string;
  is_active?: boolean;
}

export interface TkoOrganizationItem {
  id: number;
  name: string;
  dsk_org_id: number | null;
  inn: string | null;
  phone: string | null;
  is_active: boolean;
  vehicles_count: number;
  created_at: string | null;
  updated_at: string | null;
}

export interface TkoOrganizationsListApiResponse {
  items: TkoOrganizationItem[];
}

export interface TkoOrganizationDetailApiResponse {
  data: TkoOrganizationItem;
}

export interface TkoOrganizationWritePayload {
  name: string;
  dsk_org_id: number | null;
  inn: string | null;
  phone: string | null;
  is_active: boolean;
}

export interface PolygonVehicleDriverRef {
  id: number;
  lastname: string | null;
  firstname: string | null;
  patronymic: string | null;
}

export interface PolygonVehicleItem {
  id: number;
  license_number: string;
  polygon_ids: number[];
  polygons: PolygonRef[];
  model: string | null;
  type: string | null;
  volume: number | null;
  net_weight: number | null;
  compaction_ratio: number | null;
  fuel_consumption_norm: number | null;
  planned_write_off: string | null;
  status: PolygonVehicleStatus | string;
  status_label: string;
  organization: PolygonVehicleOrgRef | null;
  driver: PolygonVehicleDriverRef | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface PolygonVehiclesListApiResponse {
  items: PolygonVehicleItem[];
  pagination: PolygonPagination;
}

export interface PolygonVehicleDetailApiResponse {
  data: PolygonVehicleItem;
}

export interface PolygonVehiclesImportResult {
  created: number;
  skipped: number;
  invalid: number;
  total: number;
}

export interface PolygonVehicleFilters {
  polygonId: string;
  organizationId: string;
  status: string;
  search: string;
}

export interface PolygonVehicleWritePayload {
  license_number: string;
  polygon_ids: number[];
  status: PolygonVehicleStatus;
  model?: string | null;
  type?: string | null;
  volume?: number | null;
  net_weight?: number | null;
  compaction_ratio?: number | null;
  fuel_consumption_norm?: number | null;
  planned_write_off?: string | null;
  organization_id?: number | null;
  driver_id?: number | null;
}

export interface PolygonsState {
  polygons: PolygonItem[];
  weighGatePassword: string;
  polygonsLoading: boolean;
  polygonsError: string | null;
  polygonSaveLoading: boolean;

  activity: PolygonActivityItem[];
  activityPagination: PolygonPagination;
  activityLoading: boolean;
  activityError: string | null;

  weighings: PolygonWeighingItem[];
  weighingsSummary: PolygonWeighingSummary;
  weighingsPagination: PolygonPagination;
  weighingsLoading: boolean;
  weighingsError: string | null;

  vehicles: PolygonVehicleItem[];
  vehiclesPagination: PolygonPagination;
  vehiclesLoading: boolean;
  vehiclesError: string | null;
  vehicleSaveLoading: boolean;

  organizations: TkoOrganizationItem[];
  organizationsLoading: boolean;
  organizationsError: string | null;
  organizationSaveLoading: boolean;
}
