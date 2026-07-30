import type { TkoVehicleDriverRef } from '@/types/features/tkoVehicles';

import { TKO_VEHICLE_STATUS_CHOICES } from './constants';

export function formatDriverName(
  driver: TkoVehicleDriverRef | null | undefined,
): string {
  if (!driver) return '—';
  return [driver.lastname, driver.firstname, driver.patronymic]
    .filter(Boolean)
    .join(' ')
    .trim() || '—';
}

export function formatDecimal(value: string | number | null | undefined): string {
  if (value == null || value === '') return '—';
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return String(value);
  return num.toLocaleString('ru-RU', { maximumFractionDigits: 3 });
}

export function computeCapacity(
  volume: number | null | undefined,
  compactionRatio: number | null | undefined,
): string {
  if (volume == null || compactionRatio == null) return '—';
  if (!Number.isFinite(volume) || !Number.isFinite(compactionRatio)) return '—';
  return formatDecimal(volume * compactionRatio);
}

export function getTkoVehicleStatusColor(
  status: string,
): 'accent' | 'warning' | 'success' | 'danger' | 'default' {
  switch (status) {
    case 'active':
      return 'success';
    case 'inactive':
      return 'warning';
    case 'written_off':
      return 'default';
    default:
      return 'default';
  }
}

export function getTkoVehicleStatusLabel(status: string): string {
  return (
    TKO_VEHICLE_STATUS_CHOICES.find((choice) => choice.value === status)?.label
    ?? status
  );
}

export function emptyToNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

export function emptyToNumberNull(value: string): number | null {
  const trimmed = value.trim().replace(',', '.');
  if (trimmed === '') return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : null;
}
