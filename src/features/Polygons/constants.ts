import type { PolygonVehicleStatus } from '@/types/features/polygons';

export const POLYGONS_ALLOWED_ROLES = ['ROLE_TKO', 'ROLE_ANALYTIC', 'ROLE_ADMIN'] as const;

export const DEFAULT_PAGE_SIZE = 25;

export const ALL_FILTER_KEY = '__all__';

export const POLYGONS_TAB_KEYS = {
  WEIGHINGS: 'weighings',
  VEHICLES: 'vehicles',
  POLYGONS: 'polygons',
  ORGANIZATIONS: 'organizations',
} as const;

export type PolygonsTabKey = (typeof POLYGONS_TAB_KEYS)[keyof typeof POLYGONS_TAB_KEYS];

export const POLYGONS_TABS: ReadonlyArray<{ value: PolygonsTabKey; label: string }> = [
  { value: POLYGONS_TAB_KEYS.WEIGHINGS, label: 'Взвешивания' },
  { value: POLYGONS_TAB_KEYS.VEHICLES, label: 'Автомобили' },
  { value: POLYGONS_TAB_KEYS.POLYGONS, label: 'Полигоны' },
  { value: POLYGONS_TAB_KEYS.ORGANIZATIONS, label: 'Организации' },
];

export const ORGANIZATION_ACTIVITY_TABS: ReadonlyArray<{ value: string; label: string }> = [
  { value: ALL_FILTER_KEY, label: 'Все' },
  { value: 'active', label: 'Активные' },
  { value: 'inactive', label: 'Неактивные' },
];

export const WEIGHING_DIRECTORY_TABS: ReadonlyArray<{ value: string; label: string }> = [
  { value: ALL_FILTER_KEY, label: 'Все' },
  { value: 'true', label: 'В справочнике' },
  { value: 'false', label: 'Неизвестные' },
];

export const VEHICLE_STATUS_CHOICES: ReadonlyArray<{
  value: PolygonVehicleStatus;
  label: string;
}> = [
  { value: 'active', label: 'В работе' },
  { value: 'inactive', label: 'Неактивна' },
  { value: 'written_off', label: 'Списана' },
];

export const VEHICLE_STATUS_TABS: ReadonlyArray<{ value: string; label: string }> = [
  { value: ALL_FILTER_KEY, label: 'Все' },
  ...VEHICLE_STATUS_CHOICES,
];
