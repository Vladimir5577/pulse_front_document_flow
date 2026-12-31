import type {
  PolygonCameraStatus,
  PolygonScaleStatus,
  PolygonVehicleDriverRef,
  PolygonVehicleStatus,
} from '@/types/features/polygons';

const LATIN_LETTER_RE = /[A-Za-z]/;

export function hasLatinLetters(raw: string): boolean {
  return LATIN_LETTER_RE.test(raw);
}

export function formatPlateInput(raw: string): string {
  return raw.replace(/[\s-]+/g, '').toUpperCase();
}

export function formatWeightKg(weightKg: number): string {
  return `${weightKg.toLocaleString('ru-RU')} кг`;
}

export function formatSignedWeightKg(weightKg: number): string {
  const prefix = weightKg > 0 ? '+' : '';
  return `${prefix}${weightKg.toLocaleString('ru-RU')} кг`;
}

export function getScaleStatusMeta(status: PolygonScaleStatus | string): {
  label: string;
  color: 'success' | 'warning' | 'danger' | 'default';
} {
  if (status === 'ok') return { label: 'Работают правильно', color: 'success' };
  if (status === 'malfunction') return { label: 'Работают неправильно', color: 'warning' };
  if (status === 'offline') return { label: 'Не работают', color: 'danger' };
  return { label: status || '—', color: 'default' };
}

export function getCameraStatusMeta(status: PolygonCameraStatus | string): {
  label: string;
  color: 'success' | 'danger' | 'default';
} {
  if (status === 'ok') return { label: 'Работает', color: 'success' };
  if (status === 'offline') return { label: 'Не работает', color: 'danger' };
  return { label: status || '—', color: 'default' };
}

export function formatWeightTonnes(weightKg: number): string {
  const tonnes = weightKg / 1000;
  return `${tonnes.toLocaleString('ru-RU', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} т`;
}

export function formatDateTimeRu(iso: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function formatDriverName(driver: PolygonVehicleDriverRef | null): string {
  if (!driver) return '—';
  const parts = [driver.lastname, driver.firstname, driver.patronymic].filter(Boolean);
  return parts.length > 0 ? parts.join(' ') : '—';
}

export function getVehicleStatusColor(
  status: PolygonVehicleStatus | string,
): 'success' | 'warning' | 'danger' | 'default' {
  if (status === 'active') return 'success';
  if (status === 'inactive') return 'warning';
  if (status === 'written_off') return 'danger';
  return 'default';
}

export function buildWeighGateCarsUrl(
  origin: string,
  password: string,
  polygonId?: number,
): string {
  const base = origin.replace(/\/+$/, '');
  const parts: string[] = [];
  if (polygonId != null) {
    parts.push(`polygon_id=${encodeURIComponent(String(polygonId))}`);
  }
  parts.push(password ? `password=${encodeURIComponent(password)}` : 'password=<PASSWORD>');
  return `${base}/spa/api/tko/weigh-gate/cars?${parts.join('&')}`;
}

export function buildWeighGatePostUrl(
  origin: string,
  password: string,
  polygonId: number,
): string {
  const base = origin.replace(/\/+$/, '');
  const parts = [
    `polygon_id=${encodeURIComponent(String(polygonId))}`,
    password ? `password=${encodeURIComponent(password)}` : 'password=<PASSWORD>',
  ];
  return `${base}/spa/api/tko/weigh-gate/weighings?${parts.join('&')}`;
}

export function buildWeighingPhotoUrl(id: number): string {
  return `/spa/api/tko/polygons/weighings/${id}/photo`;
}
