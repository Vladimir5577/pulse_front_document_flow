import type { PurchaseChoice } from '@/types/features/purchases';

/** Роли, которым видна ссылка «Категории» и доступен справочник. */
export const PURCHASE_CATEGORIES_ROLES = [
  'ROLE_PURCHASE_DEPARTMENT',
  'ROLE_PURCHASE_DIRECTOR',
  'ROLE_ADMIN',
] as const;

/**
 * У каждой настройки свой владелец, и это не формальность: порог согласования
 * директор ставит СЕБЕ, а потолок быстрой заявки — регламент отдела закупок.
 * Права зеркалят бэкенд (PurchaseController::updateSettings).
 */
export const PURCHASE_CEO_THRESHOLD_ROLES = [
  'ROLE_PURCHASE_DIRECTOR',
  'ROLE_ADMIN',
] as const;

export const PURCHASE_FAST_LIMIT_ROLES = [
  'ROLE_PURCHASE_DEPARTMENT',
  'ROLE_ADMIN',
] as const;

/** Кому вообще открыт экран настроек. */
export const PURCHASE_SETTINGS_ROLES = [
  ...PURCHASE_CEO_THRESHOLD_ROLES,
  ...PURCHASE_FAST_LIMIT_ROLES,
] as const;

/** Как INVENTORY_NAV_LINK_CLASS — верхние ссылки модуля. */
export const PURCHASE_NAV_LINK_CLASS =
  'rounded-xl bg-surface font-semibold text-accent backdrop-blur-md hover:bg-surface/90 hover:underline underline-offset-2';

/** Маршруты согласования ведут отдел закупок и директор. */
export const PURCHASE_ROUTE_TEMPLATE_ROLES = [
  'ROLE_PURCHASE_DEPARTMENT',
  'ROLE_PURCHASE_DIRECTOR',
  'ROLE_ADMIN',
] as const;

/** Админские экраны — в сайдбаре их нет, вход только отсюда. */
export const PURCHASE_ADMIN_LINKS = [
  { href: '/purchases/categories', label: 'Категории закупок', roles: PURCHASE_CATEGORIES_ROLES },
  { href: '/purchases/route-templates', label: 'Маршруты согласования', roles: PURCHASE_ROUTE_TEMPLATE_ROLES },
  { href: '/purchases/settings', label: 'Настройки', roles: PURCHASE_SETTINGS_ROLES },
] as const;

/**
 * Роли, которые осмысленно ставить согласующими.
 *
 * Список курируемый, а не все роли портала: выбор «Роль аналитики ТКО» в
 * маршруте закупки — почти наверняка промах. Значения всё равно проверяются
 * на бэкенде по enum UserRole, плюс там же проверка «у роли есть носители».
 */
export const PURCHASE_APPROVER_ROLE_CHOICES: readonly PurchaseChoice[] = [
  { value: 'ROLE_PURCHASE_DEPARTMENT', label: 'Отдел закупок' },
  { value: 'ROLE_PURCHASE_DIRECTOR', label: 'Директор закупок' },
  { value: 'ROLE_PURCHASE_FINANCE_DIRECTOR', label: 'Финансовый директор' },
  { value: 'ROLE_PURCHASE_INVOICE', label: 'Плательщик закупок' },
  { value: 'ROLE_FINANCE', label: 'Бухгалтерия' },
  { value: 'ROLE_MANAGER', label: 'Менеджер' },
] as const;

/** Вид адресата шага маршрута. */
export const PURCHASE_APPROVER_KIND_CHOICES: readonly PurchaseChoice[] = [
  { value: 'ROLE', label: 'Роль' },
  { value: 'USER', label: 'Сотрудник' },
  { value: 'CATEGORY_RESPONSIBLE', label: 'Ответственные за категорию' },
] as const;

/** Назначение шаблона: стартовый под кнопку создания или заготовка. */
export const PURCHASE_TEMPLATE_PURPOSE_CHOICES: readonly PurchaseChoice[] = [
  { value: '', label: 'Заготовка (применяет отдел закупок вручную)' },
  { value: 'FAST', label: 'По умолчанию для быстрой заявки' },
  { value: 'STANDARD', label: 'По умолчанию для обычной заявки' },
] as const;
export const DEFAULT_PURCHASE_PAGE_SIZE = 20;

/**
 * Статусы заявки. Согласование ими больше не описывается: весь его отрезок —
 * один ON_APPROVAL, а «у кого заявка» лежит в шагах маршрута. Поэтому новый
 * согласующий не добавляет сюда ничего.
 */
export const PURCHASE_STATUS_CHOICES: readonly PurchaseChoice[] = [
  { value: 'DRAFT', label: 'Черновик' },
  { value: 'ON_APPROVAL', label: 'На согласовании' },
  { value: 'APPROVED', label: 'Согласовано' },
  { value: 'REJECTED', label: 'Возвращено на доработку' },
  { value: 'INVOICE_SENT', label: 'Счёт на оплате' },
  { value: 'INVOICE_PAID', label: 'Оплачено' },
  { value: 'DELIVERED', label: 'Доставлено' },
  { value: 'DONE', label: 'Выполнено' },
  { value: 'CANCELLED', label: 'Отменено' },
] as const;

/**
 * Хвост степпера — конвейер исполнения. Он одинаков для всех заявок и остаётся
 * статусами, потому что списки и отчётность должны работать одинаково для любой
 * заявки, а «этап номер 4» у разных маршрутов означает разное.
 *
 * Голова степпера — шаги маршрута, они приходят с бэка и у каждой заявки свои.
 */
export const PURCHASE_EXECUTION_STEPS: readonly PurchaseChoice[] = [
  { value: 'APPROVED', label: 'Согласовано' },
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

/**
 * Дефолт директорского фильтра — рабочая очередь: заявка в пути, от подачи до
 * оплаты, без завершённых и возвращённых.
 *
 * Порога по сумме здесь больше НЕТ: ниже своего порога директор в маршрутах не
 * появляется вовсе, отсекать мелочёвку отдельным числом незачем — и это число
 * перестало разъезжаться с настройкой.
 */
export const DIRECTOR_DEFAULT_FILTER = {
  statuses: ['ON_APPROVAL', 'APPROVED', 'INVOICE_SENT', 'INVOICE_PAID'] as string[],
  minAmount: null as number | null,
};

/** Ключ localStorage с директорским фильтром. Версия в ключе — чтобы смена
 *  состава статусов не оставляла в сохранённом выборе дырок: сбрасываем на дефолт. */
export const DIRECTOR_FILTER_STORAGE_KEY = 'purchases:director-filter:v3';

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
