export const TKO_VEHICLE_STATUS_CHOICES = [
  { value: 'active', label: 'В работе' },
  { value: 'inactive', label: 'Неактивна' },
  { value: 'written_off', label: 'Списана' },
] as const;

export const DEFAULT_TKO_VEHICLE_PAGE_SIZE = 20;

export const TKO_VEHICLE_DETAIL_MIN_SIZE = 30;
export const TKO_VEHICLE_DETAIL_DEFAULT_SIZE = 50;
export const TKO_VEHICLE_DETAIL_MAX_SIZE = 80;

export const TKO_VEHICLE_RESIZABLE_AUTO_SAVE_ID = 'tko-vehicles:detail';
export const TKO_VEHICLE_LIST_PANEL_ID = 'tko-vehicles-list';
export const TKO_VEHICLE_DETAIL_PANEL_ID = 'tko-vehicles-detail';

export const TKO_VEHICLES_API = '/spa/api/analytics/tko/vehicles';
