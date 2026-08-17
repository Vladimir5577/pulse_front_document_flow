export type CatalogSectionId = 'stationery' | 'water';

export type CatalogCategoryId =
  | 'paper'
  | 'writing'
  | 'fastening'
  | 'glue'
  | 'tools'
  | 'water';

export interface CatalogSection {
  id: CatalogSectionId;
  name: string;
}

export interface CatalogCategory {
  id: CatalogCategoryId;
  sectionId: CatalogSectionId;
  name: string;
}

export interface CatalogProduct {
  id: string;
  categoryId: CatalogCategoryId;
  /** Короткое имя — первая строка карточки. */
  name: string;
  /** Формат, размер, фасовка — вторая строка вместе с единицей. */
  spec?: string;
  unit: string;
  /** Код товара на tis-kanc.ru, если известен. */
  tisCode?: string;
}

const nb = '\u00a0';

/** Полное наименование для заявки и поиска. */
export function productFullName(product: CatalogProduct): string {
  return product.spec ? `${product.name}, ${product.spec}` : product.name;
}

/** Подпись под именем: характеристика · единица. */
export function productMeta(product: CatalogProduct): string {
  return product.spec ? `${product.spec} · ${product.unit}` : product.unit;
}

export const CATALOG_SECTIONS: CatalogSection[] = [
  { id: 'stationery', name: 'Канцтовары' },
  { id: 'water', name: 'Питьевая вода' },
];

export const CATALOG_CATEGORIES: CatalogCategory[] = [
  { id: 'paper', sectionId: 'stationery', name: 'Бумага и папки' },
  { id: 'writing', sectionId: 'stationery', name: 'Для письма' },
  { id: 'fastening', sectionId: 'stationery', name: 'Скрепление' },
  { id: 'glue', sectionId: 'stationery', name: 'Клей и лента' },
  { id: 'tools', sectionId: 'stationery', name: 'Инструменты' },
  { id: 'water', sectionId: 'water', name: 'Вода' },
];

const categoryById = Object.fromEntries(CATALOG_CATEGORIES.map((c) => [c.id, c]));

export function productSectionId(product: CatalogProduct): CatalogSectionId {
  return categoryById[product.categoryId]?.sectionId ?? 'stationery';
}

/**
 * Популярные позиции из разбора заявок отделов.
 * Цену автор не указывает: в заявку уходит 0, сумму ставит отдел закупок.
 */
export const CATALOG_PRODUCTS: CatalogProduct[] = [
  { id: 'paper-a4', categoryId: 'paper', name: 'Бумага офисная', spec: `А4, 500${nb}лист.`, unit: 'пачка' },
  { id: 'pens-blue', categoryId: 'writing', name: 'Ручка шариковая', spec: 'синяя', unit: 'шт', tisCode: '144385' },
  { id: 'pencil', categoryId: 'writing', name: 'Карандаш простой', spec: 'HB', unit: 'шт' },
  { id: 'highlighter', categoryId: 'writing', name: 'Текстовыделитель', unit: 'шт' },
  { id: 'eraser', categoryId: 'writing', name: 'Ластик', unit: 'шт' },
  { id: 'corrector', categoryId: 'writing', name: 'Корректор', spec: 'ленточный', unit: 'шт' },
  { id: 'clips', categoryId: 'fastening', name: 'Скрепки', spec: `28${nb}мм`, unit: 'уп.' },
  { id: 'binder-clips', categoryId: 'fastening', name: 'Зажимы для бумаги', spec: `25${nb}мм`, unit: 'уп.' },
  { id: 'stapler', categoryId: 'fastening', name: 'Степлер', spec: '№24/6', unit: 'шт' },
  { id: 'staples-246', categoryId: 'fastening', name: 'Скобы для степлера', spec: '№24/6', unit: 'уп.' },
  { id: 'staples-10', categoryId: 'fastening', name: 'Скобы для степлера', spec: '№10', unit: 'уп.' },
  { id: 'files-a4', categoryId: 'paper', name: 'Файлы-вкладыши', spec: 'А4', unit: 'уп.' },
  { id: 'corner-folder', categoryId: 'paper', name: 'Папка-уголок', spec: 'А4', unit: 'шт' },
  { id: 'skoroshiv', categoryId: 'paper', name: 'Скоросшиватель', spec: `пластиковый А4`, unit: 'шт' },
  { id: 'registrator', categoryId: 'paper', name: 'Папка-регистратор', spec: `А4, 75${nb}мм`, unit: 'шт' },
  { id: 'glue-stick', categoryId: 'glue', name: 'Клей-карандаш', unit: 'шт' },
  { id: 'glue-pva', categoryId: 'glue', name: 'Клей ПВА', unit: 'шт' },
  { id: 'tape', categoryId: 'glue', name: 'Скотч', spec: 'прозрачный', unit: 'шт' },
  { id: 'sticky-notes', categoryId: 'writing', name: 'Стикеры', spec: `75×75${nb}мм`, unit: 'уп.' },
  { id: 'note-block', categoryId: 'writing', name: 'Блок для записей', spec: `9×9${nb}см`, unit: 'шт' },
  { id: 'bookmarks', categoryId: 'writing', name: 'Закладки самоклеящиеся', unit: 'уп.' },
  { id: 'scissors', categoryId: 'tools', name: 'Ножницы', unit: 'шт' },
  { id: 'ruler', categoryId: 'tools', name: 'Линейка', spec: `15${nb}см`, unit: 'шт' },
  { id: 'calculator', categoryId: 'tools', name: 'Калькулятор', unit: 'шт' },
  { id: 'tray', categoryId: 'tools', name: 'Лоток для бумаг', spec: 'горизонтальный', unit: 'шт' },
  { id: 'organizer', categoryId: 'tools', name: 'Органайзер', spec: 'настольный', unit: 'шт' },
  { id: 'water-20l', categoryId: 'water', name: 'Бутыль питьевой воды', spec: `20${nb}л`, unit: 'шт' },
  { id: 'water-pump', categoryId: 'water', name: 'Помпа для воды', unit: 'шт' },
  { id: 'water-empty', categoryId: 'water', name: 'Пустой бутыль', spec: `20${nb}л`, unit: 'шт' },
];

export const productById = Object.fromEntries(CATALOG_PRODUCTS.map((p) => [p.id, p]));
