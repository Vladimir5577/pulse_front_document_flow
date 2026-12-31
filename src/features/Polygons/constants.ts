import type {
  PolygonCameraStatus,
  PolygonScaleStatus,
  PolygonVehicleStatus,
} from '@/types/features/polygons';

export const POLYGONS_ALLOWED_ROLES = ['ROLE_ADMIN'] as const;

export const DEFAULT_PAGE_SIZE = 25;

export const ALL_FILTER_KEY = '__all__';

export const POLYGONS_TABS: ReadonlyArray<{ href: string; label: string }> = [
  { href: '/weighing', label: 'Взвешивания' },
  { href: '/weighing/vehicles', label: 'Автомобили' },
  { href: '/weighing/polygons', label: 'Полигоны' },
  { href: '/weighing/activity', label: 'Активность полигонов' },
  { href: '/weighing/organizations', label: 'Организации' },
];

export const SCALE_STATUS_CHOICES: ReadonlyArray<{
  value: PolygonScaleStatus;
  label: string;
}> = [
  { value: 'ok', label: 'Работают правильно' },
  { value: 'malfunction', label: 'Работают неправильно' },
  { value: 'offline', label: 'Не работают' },
];

export const CAMERA_STATUS_CHOICES: ReadonlyArray<{
  value: PolygonCameraStatus;
  label: string;
}> = [
  { value: 'ok', label: 'Работает' },
  { value: 'offline', label: 'Не работает' },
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
