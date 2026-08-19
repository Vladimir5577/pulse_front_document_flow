import type { PurchaseCapability, PurchaseChoice } from '@/types/features/purchases';

/** Как INVENTORY_NAV_LINK_CLASS — верхние ссылки модуля. */
export const PURCHASE_NAV_LINK_CLASS =
  'rounded-xl bg-surface font-semibold text-accent backdrop-blur-md hover:bg-surface/90 hover:underline underline-offset-2';

interface PurchaseAdminLink {
  href: string;
  label: string;
  /** Пускает это полномочие модуля. */
  capability?: PurchaseCapability;
  /** Выдача прав: состав участников и их роли ведёт только админ. */
  adminOnly?: true;
}

/**
 * Админские экраны — в сайдбаре их нет, вход только отсюда.
 *
 * Гейт здесь зеркалит бэкенд: справочники открыты полномочию модуля, а участники
 * и маршруты — админу. Участники потому, что через их роли выписываются сами
 * полномочия, маршруты — потому что это регламент: кого в закупках спрашивают.
 */
export const PURCHASE_ADMIN_LINKS: readonly PurchaseAdminLink[] = [
  { href: '/purchases/categories', label: 'Категории закупок', capability: 'MANAGE_DICTIONARIES' },
  { href: '/purchases/settings', label: 'Настройки', capability: 'MANAGE_DICTIONARIES' },
  { href: '/purchases/approvers', label: 'Участники', adminOnly: true },
  { href: '/purchases/routes', label: 'Маршруты согласования', adminOnly: true },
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
 *
 * Отдельного «счёт отправлен» между согласованием и оплатой нет: счёт приходит
 * в пакете документов отдела закупок ещё внутри маршрута, а платит финдиректор
 * сразу после своей подписи — отмечать нечего.
 */
export const PURCHASE_EXECUTION_STEPS: readonly PurchaseChoice[] = [
  { value: 'APPROVED', label: 'Согласовано' },
  { value: 'INVOICE_PAID', label: 'Оплачено' },
  { value: 'DELIVERED', label: 'Доставлено' },
  { value: 'DONE', label: 'Выполнено' },
] as const;

/** Статусы, видимые тому, кто видит все заявки — зеркало PurchaseStatus::getNonDraft()
 *  на бэке: весь путь заявки, кроме черновиков. Теги фильтра показываем только по ним. */
export const DIRECTOR_STATUS_VALUES: readonly string[] = PURCHASE_STATUS_CHOICES
  .map((choice) => choice.value)
  .filter((value) => value !== 'DRAFT');

/**
 * Дефолт директорского фильтра — рабочая очередь: заявка в пути, от подачи до
 * оплаты, без завершённых и возвращённых.
 *
 * Порога по сумме здесь нет: обычные заявки директор видит все, отсекать
 * мелочёвку отдельным числом незачем.
 */
export const DIRECTOR_DEFAULT_FILTER = {
  statuses: ['ON_APPROVAL', 'APPROVED', 'INVOICE_PAID'] as string[],
  minAmount: null as number | null,
};

/** Ключ localStorage с директорским фильтром. Версия в ключе — чтобы смена
 *  состава статусов не оставляла в сохранённом выборе дырок: сбрасываем на дефолт. */
export const DIRECTOR_FILTER_STORAGE_KEY = 'purchases:director-filter:v4';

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
  { value: 'CONTRACT', label: 'Договор' },
  { value: 'UPD', label: 'УПД' },
  { value: 'OTHER', label: 'Прочее' },
] as const;
