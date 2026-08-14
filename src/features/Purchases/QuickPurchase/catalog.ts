export type CatalogSectionId = 'stationery' | 'water';

export type CatalogCategoryId =
  | 'paper'
  | 'writing'
  | 'fastening'
  | 'folders'
  | 'glue'
  | 'notes'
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
  estimatedPrice: number;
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
  { id: 'paper', sectionId: 'stationery', name: 'Бумага' },
  { id: 'writing', sectionId: 'stationery', name: 'Письмо' },
  { id: 'fastening', sectionId: 'stationery', name: 'Скрепление' },
  { id: 'folders', sectionId: 'stationery', name: 'Папки и файлы' },
  { id: 'glue', sectionId: 'stationery', name: 'Клей и лента' },
  { id: 'notes', sectionId: 'stationery', name: 'Для записей' },
  { id: 'tools', sectionId: 'stationery', name: 'Инструменты' },
  { id: 'water', sectionId: 'water', name: 'Вода' },
];

const categoryById = Object.fromEntries(CATALOG_CATEGORIES.map((c) => [c.id, c]));

export function productSectionId(product: CatalogProduct): CatalogSectionId {
  return categoryById[product.categoryId]?.sectionId ?? 'stationery';
}

/**
 * Популярные позиции из разбора заявок отделов.
 * Цены — ориентир до GET /spa/api/purchases/catalog: бэк подставит закупочные.
 */
export const CATALOG_PRODUCTS: CatalogProduct[] = [
  { id: 'paper-a4', categoryId: 'paper', name: 'Бумага офисная', spec: `А4, 500${nb}лист.`, unit: 'пачка', estimatedPrice: 420 },
  { id: 'pens-blue', categoryId: 'writing', name: 'Ручка шариковая', spec: 'синяя', unit: 'шт', estimatedPrice: 28, tisCode: '144385' },
  { id: 'pencil', categoryId: 'writing', name: 'Карандаш простой', spec: 'HB', unit: 'шт', estimatedPrice: 18 },
  { id: 'highlighter', categoryId: 'writing', name: 'Текстовыделитель', unit: 'шт', estimatedPrice: 45 },
  { id: 'eraser', categoryId: 'writing', name: 'Ластик', unit: 'шт', estimatedPrice: 22 },
  { id: 'corrector', categoryId: 'writing', name: 'Корректор', spec: 'ленточный', unit: 'шт', estimatedPrice: 62 },
  { id: 'clips', categoryId: 'fastening', name: 'Скрепки', spec: `28${nb}мм`, unit: 'уп.', estimatedPrice: 55 },
  { id: 'binder-clips', categoryId: 'fastening', name: 'Зажимы для бумаги', spec: `25${nb}мм`, unit: 'уп.', estimatedPrice: 95 },
  { id: 'stapler', categoryId: 'fastening', name: 'Степлер', spec: '№24/6', unit: 'шт', estimatedPrice: 280 },
  { id: 'staples-246', categoryId: 'fastening', name: 'Скобы для степлера', spec: '№24/6', unit: 'уп.', estimatedPrice: 42 },
  { id: 'staples-10', categoryId: 'fastening', name: 'Скобы для степлера', spec: '№10', unit: 'уп.', estimatedPrice: 35 },
  { id: 'files-a4', categoryId: 'folders', name: 'Файлы-вкладыши', spec: 'А4', unit: 'уп.', estimatedPrice: 95 },
  { id: 'corner-folder', categoryId: 'folders', name: 'Папка-уголок', spec: 'А4', unit: 'шт', estimatedPrice: 15 },
  { id: 'skoroshiv', categoryId: 'folders', name: 'Скоросшиватель', spec: `пластиковый А4`, unit: 'шт', estimatedPrice: 22 },
  { id: 'registrator', categoryId: 'folders', name: 'Папка-регистратор', spec: `А4, 75${nb}мм`, unit: 'шт', estimatedPrice: 195 },
  { id: 'glue-stick', categoryId: 'glue', name: 'Клей-карандаш', unit: 'шт', estimatedPrice: 48 },
  { id: 'glue-pva', categoryId: 'glue', name: 'Клей ПВА', unit: 'шт', estimatedPrice: 78 },
  { id: 'tape', categoryId: 'glue', name: 'Скотч', spec: 'прозрачный', unit: 'шт', estimatedPrice: 72 },
  { id: 'sticky-notes', categoryId: 'notes', name: 'Стикеры', spec: `75×75${nb}мм`, unit: 'уп.', estimatedPrice: 72 },
  { id: 'note-block', categoryId: 'notes', name: 'Блок для записей', spec: `9×9${nb}см`, unit: 'шт', estimatedPrice: 85 },
  { id: 'bookmarks', categoryId: 'notes', name: 'Закладки самоклеящиеся', unit: 'уп.', estimatedPrice: 68 },
  { id: 'scissors', categoryId: 'tools', name: 'Ножницы', unit: 'шт', estimatedPrice: 145 },
  { id: 'ruler', categoryId: 'tools', name: 'Линейка', spec: `15${nb}см`, unit: 'шт', estimatedPrice: 28 },
  { id: 'calculator', categoryId: 'tools', name: 'Калькулятор', unit: 'шт', estimatedPrice: 490 },
  { id: 'tray', categoryId: 'tools', name: 'Лоток для бумаг', spec: 'горизонтальный', unit: 'шт', estimatedPrice: 240 },
  { id: 'organizer', categoryId: 'tools', name: 'Органайзер', spec: 'настольный', unit: 'шт', estimatedPrice: 380 },
  { id: 'water-20l', categoryId: 'water', name: 'Бутыль питьевой воды', spec: `20${nb}л`, unit: 'шт', estimatedPrice: 350 },
  { id: 'water-pump', categoryId: 'water', name: 'Помпа для воды', unit: 'шт', estimatedPrice: 590 },
  { id: 'water-empty', categoryId: 'water', name: 'Пустой бутыль', spec: `20${nb}л`, unit: 'шт', estimatedPrice: 250 },
];

export const productById = Object.fromEntries(CATALOG_PRODUCTS.map((p) => [p.id, p]));
