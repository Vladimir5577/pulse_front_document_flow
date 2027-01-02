import type { InventoryUserRef } from '@/types/features/inventory';

import { INVENTORY_STATUS_CHOICES } from './constants';

export function getInventoryStatusLabel(status: string): string {
  return INVENTORY_STATUS_CHOICES.find((choice) => choice.value === status)?.label ?? status;
}

export function getInventoryStatusColor(
  status: string,
): 'accent' | 'warning' | 'success' | 'danger' | 'default' {
  switch (status) {
    case 'in_use':
      return 'success';
    case 'under_repair':
      return 'warning';
    case 'written_off':
      return 'danger';
    default:
      return 'accent';
  }
}

/** Активная кнопка смены статуса — цвет как у Chip. */
export function getInventoryStatusButtonClass(status: string): string {
  switch (status) {
    case 'in_use':
      return 'bg-success text-success-foreground hover:bg-success';
    case 'under_repair':
      return 'bg-warning text-warning-foreground hover:bg-warning';
    case 'written_off':
      return 'bg-danger text-danger-foreground hover:bg-danger';
    default:
      return 'bg-accent text-accent-foreground hover:bg-accent';
  }
}

/** «Иванов П. С.» — в узкой колонке полное ФИО не помещается. */
export function formatUserShort(user: InventoryUserRef | null): string {
  if (!user) return '—';

  const initials = [user.firstname, user.patronymic]
    .filter((part) => part && part !== '-')
    .map((part) => `${part.charAt(0)}.`)
    .join(' ');
  const lastname = user.lastname && user.lastname !== '-' ? user.lastname : (user.login ?? '');

  return initials ? `${lastname} ${initials}` : lastname || '—';
}

export function formatUserFull(user: InventoryUserRef | null): string {
  if (!user) return '—';

  const parts = [user.lastname, user.firstname, user.patronymic].filter(
    (part) => part && part !== '-',
  );

  return parts.length > 0 ? parts.join(' ') : (user.login ?? '—');
}

export function formatInventoryPrice(price: string | null): string {
  if (!price) return '—';

  const amount = Number(price);
  if (Number.isNaN(amount)) return price;

  return `${amount.toLocaleString('ru-RU', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ₽`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} КБ`;

  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
}

/** Человекочитаемая расшифровка записи истории для второй строки. */
export function formatHistoryDetails(entry: {
  action: string;
  oldStatus: string | null;
  newStatus: string | null;
  oldAssignedTo: InventoryUserRef | null;
  newAssignedTo: InventoryUserRef | null;
  comment: string | null;
}): string {
  if (entry.newStatus) {
    return `${entry.oldStatus ? getInventoryStatusLabel(entry.oldStatus) : '—'} → ${getInventoryStatusLabel(entry.newStatus)}`;
  }
  if (entry.action === 'assigned' || entry.action === 'unassigned') {
    return `${formatUserFull(entry.oldAssignedTo)} → ${formatUserFull(entry.newAssignedTo)}`;
  }
  return entry.comment ?? '';
}
