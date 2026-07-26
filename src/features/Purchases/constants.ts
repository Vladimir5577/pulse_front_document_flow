import type { PurchaseChoice } from '@/types/features/purchases';

export const DEFAULT_PURCHASE_PAGE_SIZE = 20;

export const PURCHASE_STATUS_CHOICES: readonly PurchaseChoice[] = [
  { value: 'DRAFT', label: 'Черновик' },
  { value: 'PENDING_REVIEW', label: 'На рассмотрении' },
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
  { value: 'PENDING_REVIEW', label: 'На рассмотрении' },
  { value: 'PENDING_APPROVAL', label: 'На согласовании' },
  { value: 'APPROVED', label: 'Согласовано' },
  { value: 'IN_PROGRESS', label: 'В работе' },
  { value: 'AWAITING_PAYMENT', label: 'Счёт на оплате' },
  { value: 'PAID', label: 'Оплачено' },
  { value: 'DELIVERED', label: 'Доставлено' },
  { value: 'DONE', label: 'Выполнено' },
] as const;

/** Закон закупки (значения — enum PurchaseLaw на бэке). */
export const PURCHASE_LAW_CHOICES: readonly PurchaseChoice[] = [
  { value: 'FZ_44', label: '44-ФЗ' },
  { value: 'FZ_223', label: '223-ФЗ' },
] as const;

/** Способ закупки (enum PurchaseMethod на бэке). */
export const PURCHASE_METHOD_CHOICES: readonly PurchaseChoice[] = [
  { value: 'COMPETITIVE', label: 'Конкурсная' },
  { value: 'SINGLE_SUPPLIER', label: 'У единственного поставщика' },
  { value: 'DIRECT', label: 'Прямая' },
] as const;

/** Тип вложения (enum PurchaseFileType на бэке). */
export const PURCHASE_FILE_TYPE_CHOICES: readonly PurchaseChoice[] = [
  { value: 'TECHNICAL_SPEC', label: 'Техническое задание' },
  { value: 'JUSTIFICATION', label: 'Пояснительная записка' },
  { value: 'OTHER', label: 'Прочее' },
] as const;

/** Роли, которым виден модуль закупок. */
export const PURCHASE_ROLES = [
  'ROLE_MANAGER',
  'ROLE_PURCHASE_DIRECTOR',
  'ROLE_PURCHASE_DEPARTMENT',
  'ROLE_ADMIN',
] as const;
