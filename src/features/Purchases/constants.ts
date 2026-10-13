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
  { href: '/purchases/categories', label: 'Категории быстрых закупок', capability: 'MANAGE_DICTIONARIES' },
  { href: '/purchases/approved-contracts', label: 'Подтвержденные договоры', capability: 'MANAGE_DICTIONARIES' },
  { href: '/purchases/approvers', label: 'Участники', adminOnly: true },
  { href: '/purchases/routes', label: 'Маршруты согласования', adminOnly: true },
] as const;

export const DEFAULT_PURCHASE_PAGE_SIZE = 20;

/** Комментарии и история в карточке заявки. */
export const PURCHASE_FEED_PAGE_SIZE = 10;

/**
 * Статусы заявки. Согласование ими не описывается: весь его отрезок — один
 * ON_APPROVAL, а «у кого заявка» лежит в этапах маршрута. Поэтому новый
 * согласующий не добавляет сюда ничего.
 *
 * Статусы исполнения остались: маршрут их проставляет, проходя этапы оплаты и
 * поставки, и по ним работают фильтры и отчётность — «покажи все оплаченные»
 * должно отвечать одинаково для заявок с разными маршрутами.
 */
export const PURCHASE_STATUS_CHOICES: readonly PurchaseChoice[] = [
  { value: 'DRAFT', label: 'Черновик' },
  { value: 'ON_APPROVAL', label: 'На согласовании' },
  { value: 'APPROVED', label: 'Согласовано' },
  { value: 'REJECTED', label: 'Возвращено на доработку' },
  { value: 'INVOICE_PAID', label: 'Оплачено' },
  { value: 'DELIVERED', label: 'Доставлено' },
  { value: 'CANCELLED', label: 'Отменено' },
] as const;

/** Статусы, видимые тому, кто видит все заявки — зеркало PurchaseStatus::getNonDraft()
 *  на бэке: весь путь заявки, кроме черновиков. Теги фильтра показываем только по ним. */
export const DIRECTOR_STATUS_VALUES: readonly string[] = PURCHASE_STATUS_CHOICES
  .map((choice) => choice.value)
  .filter((value) => value !== 'DRAFT');

/** Админ видит и чужие черновики (resolveScope на бэке — без ограничения статусов). */
export const ADMIN_STATUS_VALUES: readonly string[] = PURCHASE_STATUS_CHOICES.map(
  (choice) => choice.value,
);

/**
 * Три фильтра списка вместо чекбоксов по каждому статусу.
 *
 * Новые — заявка на первом этапе маршрута. В процессе — на любом следующем.
 * Завершенные — все этапы пройдены.
 */
export const PURCHASE_LIST_GROUPS: readonly {
  id: 'new' | 'progress' | 'done';
  label: string;
}[] = [
  { id: 'new', label: 'Новые' },
  { id: 'progress', label: 'В процессе' },
  { id: 'done', label: 'Завершенные' },
];

/** Пустой progress — без отбора по месту на маршруте. */
export const DIRECTOR_DEFAULT_FILTER = {
  statuses: [] as string[],
  minAmount: null as number | null,
  overdue: false,
  progress: '' as '' | 'new' | 'progress' | 'done',
};

/** Админ — все заявки. Пустой progress = без фильтра по этапу. */
export const ADMIN_DEFAULT_FILTER = {
  statuses: [] as string[],
  minAmount: null as number | null,
  overdue: false,
  progress: '' as '' | 'new' | 'progress' | 'done',
};

export const DIRECTOR_FILTER_STORAGE_KEY = 'purchases:director-filter';

/** Свой ключ: иначе админ подхватывает очередь директора и черновики пропадают. */
export const ADMIN_FILTER_STORAGE_KEY = 'purchases:admin-filter';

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

/** Отметка задачи маршрута: что делать с договором. */
export const PURCHASE_CONTRACT_REVIEW_CHOICES: readonly PurchaseChoice[] = [
  { value: 'REVIEW', label: 'Рецензирование' },
  { value: 'ACCEPT', label: 'Утверждение рецензий' },
] as const;

/** Статус договора справочника (enum PurchaseContractStatus на бэке). */
export const PURCHASE_CONTRACT_STATUS_CHOICES: readonly PurchaseChoice[] = [
  { value: 'ACTIVE', label: 'Действующий' },
  { value: 'VOID', label: 'Утратил силу' },
  { value: 'EXHAUSTED', label: 'Исчерпан по сумме' },
] as const;

/** Файл договора: только Word. Подписанный скан и счёт — любые. */
export const PURCHASE_CONTRACT_FILE_ACCEPT = '.doc,.docx';

export function isPurchaseContractFile(name: string): boolean {
  const lower = name.toLowerCase();
  return lower.endsWith('.doc') || lower.endsWith('.docx');
}

/** Тип вложения (enum PurchaseFileType на бэке). */
export const PURCHASE_FILE_TYPE_CHOICES: readonly PurchaseChoice[] = [
  { value: 'TECHNICAL_SPEC', label: 'Техническое задание' },
  { value: 'CONTRACT', label: 'Договор' },
  { value: 'SIGNED_CONTRACT', label: 'Подписанный договор' },
  { value: 'INVOICE', label: 'Счёт' },
  { value: 'UPD', label: 'УПД' },
  { value: 'OTHER', label: 'Прочее' },
] as const;
