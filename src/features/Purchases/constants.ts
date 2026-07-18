import type { PurchaseChoice } from '@/types/features/purchases';

export const DEFAULT_PURCHASE_PAGE_SIZE = 20;

export const PURCHASE_STATUS_CHOICES: readonly PurchaseChoice[] = [
  { value: 'DRAFT', label: 'Черновик' },
  { value: 'PENDING_APPROVAL', label: 'На согласовании' },
  { value: 'APPROVED', label: 'Согласовано' },
  { value: 'REJECTED', label: 'Возвращено на доработку' },
  { value: 'IN_PROGRESS', label: 'В работе' },
  { value: 'AWAITING_PAYMENT', label: 'Счёт на оплате' },
  { value: 'PAID', label: 'Оплачено' },
  { value: 'DELIVERED', label: 'Доставлено' },
  { value: 'DONE', label: 'Выполнено' },
  { value: 'CANCELLED', label: 'Отменено' },
] as const;

/** Шаги степпера — основной путь заявки (без REJECTED/CANCELLED). */
export const PURCHASE_STEPPER_STEPS: readonly PurchaseChoice[] = [
  { value: 'DRAFT', label: 'Черновик' },
  { value: 'PENDING_APPROVAL', label: 'На согласовании' },
  { value: 'APPROVED', label: 'Согласовано' },
  { value: 'IN_PROGRESS', label: 'В работе' },
  { value: 'AWAITING_PAYMENT', label: 'Счёт на оплате' },
  { value: 'PAID', label: 'Оплачено' },
  { value: 'DELIVERED', label: 'Доставлено' },
  { value: 'DONE', label: 'Выполнено' },
] as const;

/** Роли, которым виден модуль закупок. */
export const PURCHASE_ROLES = [
  'ROLE_MANAGER',
  'ROLE_PURCHASE_DIRECTOR',
  'ROLE_PURCHASE_DEPARTMENT',
  'ROLE_ADMIN',
] as const;
