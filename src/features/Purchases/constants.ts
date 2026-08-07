import type { PurchaseChoice } from '@/types/features/purchases';

/** Роли, которым видна ссылка «Категории» и доступен справочник. */
export const PURCHASE_CATEGORIES_ROLES = [
  'ROLE_PURCHASE_DEPARTMENT',
  'ROLE_PURCHASE_DIRECTOR',
  'ROLE_ADMIN',
] as const;

/** Настройки модуля — директор и админ. */
export const PURCHASE_SETTINGS_ROLES = [
  'ROLE_PURCHASE_DIRECTOR',
  'ROLE_ADMIN',
] as const;

/** Как INVENTORY_NAV_LINK_CLASS — верхние ссылки модуля. */
export const PURCHASE_NAV_LINK_CLASS =
  'rounded-xl bg-surface font-semibold text-accent backdrop-blur-md hover:bg-surface/90 hover:underline underline-offset-2';

/** Админские экраны — в сайдбаре их нет, вход только отсюда. */
export const PURCHASE_ADMIN_LINKS = [
  { href: '/purchases/categories', label: 'Категории закупок', roles: PURCHASE_CATEGORIES_ROLES },
  { href: '/purchases/settings', label: 'Настройки', roles: PURCHASE_SETTINGS_ROLES },
] as const;
export const DEFAULT_PURCHASE_PAGE_SIZE = 20;

export const PURCHASE_STATUS_CHOICES: readonly PurchaseChoice[] = [
  { value: 'DRAFT', label: 'Черновик' },
  { value: 'NEW', label: 'Новая' },
  { value: 'APPROVERS_PENDING', label: 'На согласовании' },
  { value: 'APPROVERS_DONE', label: 'Согласанты подтвердили' },
  { value: 'CEO_APPROVE_PENDING', label: 'У директора' },
  { value: 'CEO_APPROVED', label: 'Согласовано' },
  { value: 'CONTRACT_PENDING', label: 'Подготовка договора' },
  { value: 'REJECTED', label: 'Возвращено на доработку' },
  { value: 'INVOICE_SENT', label: 'Счёт на оплате' },
  { value: 'INVOICE_PAID', label: 'Оплачено' },
  { value: 'DELIVERED', label: 'Доставлено' },
  { value: 'DONE', label: 'Выполнено' },
  { value: 'CANCELLED', label: 'Отменено' },
] as const;

/** Шаги степпера — основной путь заявки (без REJECTED/CANCELLED).
 *  Этап согласантов показан одним шагом APPROVERS_PENDING (APPROVERS_DONE мгновенно проскакивает). */
export const PURCHASE_STEPPER_STEPS: readonly PurchaseChoice[] = [
  { value: 'DRAFT', label: 'Черновик' },
  { value: 'NEW', label: 'Новая' },
  { value: 'APPROVERS_PENDING', label: 'На согласовании' },
  { value: 'CEO_APPROVE_PENDING', label: 'У директора' },
  { value: 'CEO_APPROVED', label: 'Согласовано' },
  { value: 'CONTRACT_PENDING', label: 'Подготовка договора' },
  { value: 'INVOICE_SENT', label: 'Счёт на оплате' },
  { value: 'INVOICE_PAID', label: 'Оплачено' },
  { value: 'DELIVERED', label: 'Доставлено' },
  { value: 'DONE', label: 'Выполнено' },
] as const;

/** Статусы, видимые директору — зеркало PurchaseStatus::getDirectorVisible() на бэке:
 *  весь путь заявки, кроме черновиков. Теги фильтра показываем только по ним. */
export const DIRECTOR_STATUS_VALUES: readonly string[] = PURCHASE_STATUS_CHOICES
  .map((choice) => choice.value)
  .filter((value) => value !== 'DRAFT');

/** Дефолт директорского фильтра: рабочая очередь директора — от подачи до оплаты,
 *  без завершённых и возвращённых, и без мелочёвки дешевле 10 000 ₽.
 *  Пользователь меняет тегами, выбор живёт в localStorage. */
export const DIRECTOR_DEFAULT_FILTER = {
  statuses: ['CEO_APPROVE_PENDING', 'CEO_APPROVED', 'CONTRACT_PENDING', 'INVOICE_SENT', 'INVOICE_PAID'] as string[],
  minAmount: 10000 as number | null,
};

/** Ключ localStorage с директорским фильтром. Версия в ключе — чтобы после добавления
 *  статуса в цепочку сохранённый выбор не оставлял дырку в очереди: сбрасываем на дефолт. */
export const DIRECTOR_FILTER_STORAGE_KEY = 'purchases:director-filter:v2';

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
  { value: 'CONTRACT', label: 'Договор' },
  { value: 'OTHER', label: 'Прочее' },
] as const;
